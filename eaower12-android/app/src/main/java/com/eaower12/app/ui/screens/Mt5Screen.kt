package com.eaower12.app.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.eaower12.app.EaViewModel
import com.eaower12.app.ui.components.AccountFace
import com.eaower12.app.ui.components.EaBrand
import com.eaower12.app.ui.components.EaCard
import com.eaower12.app.ui.components.EaField
import com.eaower12.app.ui.components.EaPrimaryButton
import com.eaower12.app.ui.components.EaSecondaryButton
import com.eaower12.app.ui.components.SectionLabel
import com.eaower12.app.ui.theme.TextMuted

@Composable
fun Mt5Screen(model: EaViewModel) {
    var login by rememberSaveable { mutableStateOf(model.session?.login?.toString().orEmpty()) }
    var server by rememberSaveable { mutableStateOf(model.session?.server.orEmpty()) }
    var email by rememberSaveable { mutableStateOf(model.identity.email) }
    var mentor by rememberSaveable { mutableStateOf(model.identity.mentorId) }
    // Never rememberSaveable: passwords must not enter saved instance state or persistent storage.
    var password by remember { mutableStateOf("") }
    LaunchedEffect(model.busy) { if (!model.busy) password = "" }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
        EaBrand("Personal MT5 gateway")
        Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            AccountFace(model.account)
            if (model.account != null) {
                EaCard {
                    SectionLabel("Connection controls")
                    Spacer(Modifier.height(10.dp))
                    Text("This account was read back from the gateway before Connected was shown. No trading password is stored.", color = TextMuted)
                    Spacer(Modifier.height(16.dp))
                    EaSecondaryButton(if (model.busy) "Refreshing…" else "Refresh verified details", { model.refreshAccount() }, Modifier.fillMaxWidth(), enabled = !model.busy)
                    Spacer(Modifier.height(10.dp))
                    EaSecondaryButton("Disconnect and remove token", model::disconnect, Modifier.fillMaxWidth(), enabled = !model.busy)
                }
            } else {
                EaCard(emphasized = true) {
                    SectionLabel("Connect a broker account")
                    Spacer(Modifier.height(8.dp))
                    Text("Use the exact server name shown by your broker. Linking is free and does not depend on a subscription.", color = TextMuted)
                    Spacer(Modifier.height(18.dp))
                    EaField(login, { login = it }, "MT5 account number", keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
                    Spacer(Modifier.height(12.dp))
                    EaField(password, { password = it }, "Trading password", secret = true)
                    Spacer(Modifier.height(12.dp))
                    EaField(server, { server = it }, "Exact broker server")
                    Spacer(Modifier.height(12.dp))
                    EaField(email, { email = it }, "Existing app email", keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
                    Spacer(Modifier.height(12.dp))
                    EaField(mentor, { mentor = it }, "Existing mentor ID")
                    Spacer(Modifier.height(18.dp))
                    EaPrimaryButton(
                        if (model.busy) "Verifying with broker…" else "Connect and verify",
                        {
                            model.connect(login, password, server, email, mentor)
                            password = ""
                        },
                        Modifier.fillMaxWidth(),
                        enabled = !model.busy,
                    )
                    Spacer(Modifier.height(10.dp))
                    Text("The first link may take up to 200 seconds. Press once; the app does not retry linking automatically.", color = TextMuted, style = MaterialTheme.typography.bodyMedium)
                }
            }
            EaCard {
                SectionLabel("Execution boundary")
                Spacer(Modifier.height(8.dp))
                Text("Order execution starts locked. The scanner can only test orders after the gateway confirms MT5 demo mode; live accounts remain blocked.", style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
