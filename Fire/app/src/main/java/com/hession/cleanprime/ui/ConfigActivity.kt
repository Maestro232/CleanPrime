package com.hession.cleanprime.ui

import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.preference.PreferenceManager
import com.hession.cleanprime.databinding.ActivityConfigBinding

class ConfigActivity : AppCompatActivity() {
    private lateinit var binding: ActivityConfigBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityConfigBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val prefs = PreferenceManager.getDefaultSharedPreferences(this)
        val defaultUrl = "https://raw.githubusercontent.com/Maestro232/CleanPrime/main/Data/manifest.json"
        binding.etManifestUrl.setText(prefs.getString("manifest_url", defaultUrl) ?: defaultUrl)

        binding.btnSave.setOnClickListener {
            val value = binding.etManifestUrl.text.toString().trim().ifEmpty { defaultUrl }
            prefs.edit().putString("manifest_url", value).apply()
            Toast.makeText(this, "Saved", Toast.LENGTH_SHORT).show()
        }
    }
}
