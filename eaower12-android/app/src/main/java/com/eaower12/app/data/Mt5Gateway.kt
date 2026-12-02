package com.eaower12.app.data

import com.eaower12.app.scanner.LocalSignal
import com.google.gson.Gson
import com.google.gson.JsonElement
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.HttpUrl.Companion.toHttpUrl
import java.io.IOException
import java.util.concurrent.TimeUnit

class GatewayFailure(val status: Int, message: String) : IOException(message)
class AmbiguousOrder : IOException("Order outcome is unknown. Scanner stopped; check positions before restarting. No retry was sent.")

/** Personal-token PHP gateway only. No admin key, provider fallback, credential logging or mutation retry. */
class Mt5Gateway(private val executionMode: () -> ExecutionMode = { ExecutionMode.LOCKED }) {
    companion object { const val BASE = "https://tradenestea.com/admin/api/mt5_gateways.php" }

    private val gson = Gson()
    private fun client(seconds: Long) = OkHttpClient.Builder()
        .connectTimeout(RequestTimeouts.CONNECT_SECONDS, TimeUnit.SECONDS)
        .readTimeout(seconds, TimeUnit.SECONDS)
        .writeTimeout(RequestTimeouts.WRITE_SECONDS, TimeUnit.SECONDS)
        .callTimeout(seconds, TimeUnit.SECONDS)
        .retryOnConnectionFailure(false)
        .followRedirects(false)
        .followSslRedirects(false)
        .build()

    private val linking = client(RequestTimeouts.LINK_SECONDS)
    private val reads = client(RequestTimeouts.READ_SECONDS)
    private val orders = client(RequestTimeouts.ORDER_SECONDS)

    private suspend fun request(
        action: String,
        path: String? = null,
        token: String? = null,
        method: String = "GET",
        body: Any? = null,
        seconds: Int? = null,
    ): JsonElement = withContext(Dispatchers.IO) {
        val url = BASE.toHttpUrl().newBuilder().addQueryParameter("a", action)
        path?.let { url.addQueryParameter("p", it) }
        seconds?.let { url.addQueryParameter("seconds", it.toString()) }
        val builder = Request.Builder().url(url.build()).header("Accept", "application/json")
        token?.let {
            require(it.isNotBlank())
            builder.header("X-MT5-Token", it)
        }
        val payload = body?.let { gson.toJson(it).toRequestBody("application/json".toMediaType()) }
        builder.method(method, if (method == "POST") payload ?: "{}".toRequestBody("application/json".toMediaType()) else payload)
        val http = if (action == "link") linking else if (method == "GET") reads else orders
        var attempt = 0
        while (true) {
            try {
                http.newCall(builder.build()).execute().use { response ->
                    val text = response.body?.string().orEmpty()
                    if (!response.isSuccessful) {
                        // Never include an upstream body: it can reflect submitted credentials.
                        throw GatewayFailure(response.code, when (response.code) {
                            401, 403 -> "MT5 session or broker login rejected (HTTP ${response.code}); log in again."
                            502, 503, 504, 530 -> "MT5 gateway unavailable (HTTP ${response.code})."
                            else -> "MT5 request rejected (HTTP ${response.code})."
                        })
                    }
                    val json = try { gson.fromJson(text, JsonElement::class.java) }
                    catch (_: Exception) { throw IOException("Invalid MT5 response") }
                    if (json == null || json.isJsonNull) throw IOException("Empty MT5 response")
                    return@withContext json
                }
            } catch (error: IOException) {
                if (error is GatewayFailure) throw error
                if (method != "GET" && action != "link") throw AmbiguousOrder()
                if (method != "GET" || attempt++ >= 1) throw error
                // Exactly one transport-only read retry. Link/order/close/modify are never retried.
            }
        }
        @Suppress("UNREACHABLE_CODE") error("Unreachable")
    }

    suspend fun link(login: Long, password: String, server: String, identity: Mt5Identity): Mt5Session {
        require(login > 0 && password.isNotEmpty() && server.isNotBlank())
        require(identity.email.contains("@") && identity.mentorId.isNotBlank())
        val result = request("link", method = "POST", body = mapOf(
            "login" to login,
            "password" to password,
            "server" to server,
            "email" to identity.email,
            "adminId" to identity.mentorId,
        )).asJsonObject
        val token = listOf("token", "id").firstNotNullOfOrNull {
            result[it]?.takeIf(JsonElement::isJsonPrimitive)?.asString?.takeIf(String::isNotBlank)
        } ?: throw IOException("Gateway did not return a personal token")
        val session = Mt5Session(token, login, server)
        verify(session)
        return session
    }

    suspend fun account(session: Mt5Session): Mt5Account =
        gson.fromJson(request("proxy", "account", session.token), Mt5Account::class.java)

    suspend fun verify(session: Mt5Session): Mt5Account {
        val account = account(session)
        if (!account.matches(session)) throw AccountMismatch()
        return account
    }

    suspend fun quote(session: Mt5Session, symbol: String): Quote {
        require(symbol.matches(Regex("[A-Za-z0-9._+#-]{1,24}")))
        val quote = gson.fromJson(request("proxy", "quote/$symbol", session.token), Quote::class.java)
        require(quote.symbol == symbol && quote.bid.isFinite() && quote.ask.isFinite() &&
            quote.bid > 0 && quote.ask >= quote.bid && quote.digits in 0..10) {
            "Invalid or mismatched broker quote"
        }
        return quote
    }

    suspend fun ticks(session: Mt5Session, symbol: String): TickHistory =
        gson.fromJson(request("proxy", "ticks/$symbol", session.token, seconds = 600), TickHistory::class.java)

    suspend fun positions(session: Mt5Session): List<Position> {
        val json = request("proxy", "positions", session.token)
        val array = if (json.isJsonArray) json.asJsonArray
            else json.asJsonObject["positions"]?.takeIf(JsonElement::isJsonArray)?.asJsonArray
                ?: throw IOException("Could not read open positions")
        return array.map { gson.fromJson(it, Position::class.java) }
    }

    private suspend fun authorizeMutation(session: Mt5Session) {
        val mode = executionMode()
        check(mode != ExecutionMode.LOCKED) { BrokerExecution.LOCKED_MESSAGE }
        BrokerExecution.require(mode, verify(session))
    }

    suspend fun order(session: Mt5Session, signal: LocalSignal, volume: Double, botName: String): OrderResult {
        authorizeMutation(session)
        require(signal.side in setOf("buy", "sell") && volume.isFinite() && volume > 0)
        listOf(signal.sl, signal.tp).forEach {
            require(it == null || (it.isFinite() && it > 0)) { "Invalid stop; no order sent" }
        }
        return gson.fromJson(request("proxy", "order", session.token, "POST", mapOf(
            "symbol" to signal.symbol,
            "side" to signal.side,
            "volume" to volume,
            "sl" to signal.sl,
            "tp" to signal.tp,
            "comment" to "$botName-auto",
            "deviation" to 20,
        )), OrderResult::class.java)
    }

    suspend fun close(session: Mt5Session, ticket: Long): OrderResult {
        authorizeMutation(session)
        require(ticket > 0) { "Invalid position ticket; no close sent" }
        return gson.fromJson(request("proxy", "close", session.token, "POST", mapOf("ticket" to ticket)), OrderResult::class.java)
    }
}
