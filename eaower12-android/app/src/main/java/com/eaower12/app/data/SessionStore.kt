package com.eaower12.app.data

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/** Stores only the verified personal token and identity. Trading passwords are never accepted here. */
class SessionStore(context: Context) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()
    private val prefs = EncryptedSharedPreferences.create(
        context,
        "eaower12_private_session",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    fun loadSession(): Mt5Session? {
        val token = prefs.getString("token", null)?.takeIf(String::isNotBlank) ?: return null
        val login = prefs.getLong("login", 0L).takeIf { it > 0 } ?: return null
        val server = prefs.getString("server", null)?.takeIf(String::isNotBlank) ?: return null
        return Mt5Session(token, login, server)
    }

    fun saveVerified(session: Mt5Session, account: Mt5Account) {
        require(account.matches(session)) { "Refusing to save an unverified MT5 session" }
        prefs.edit()
            .putString("token", session.token)
            .putLong("login", session.login)
            .putString("server", session.server)
            .apply()
    }

    fun clearSession() {
        prefs.edit().remove("token").remove("login").remove("server").apply()
    }

    fun loadIdentity(): Mt5Identity = Mt5Identity(
        prefs.getString("email", "").orEmpty(),
        prefs.getString("mentor", "").orEmpty(),
    )

    fun saveIdentity(identity: Mt5Identity) {
        prefs.edit().putString("email", identity.email).putString("mentor", identity.mentorId).apply()
    }

    fun palette(): String = prefs.getString("palette", "CRIMSON").orEmpty()
    fun savePalette(name: String) = prefs.edit().putString("palette", name).apply()
}
