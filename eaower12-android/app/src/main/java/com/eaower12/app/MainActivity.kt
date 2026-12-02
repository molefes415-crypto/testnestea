package com.eaower12.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import com.eaower12.app.ui.Eaower12App
import com.eaower12.app.ui.theme.Eaower12Theme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val model: EaViewModel = viewModel()
            Eaower12Theme(model.palette) {
                Eaower12App(model)
            }
        }
    }
}
