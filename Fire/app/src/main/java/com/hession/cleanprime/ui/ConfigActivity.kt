package com.hession.cleanprime.ui

import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.preference.PreferenceManager
import com.hession.cleanprime.R
import com.hession.cleanprime.databinding.ActivityConfigBinding

class ConfigActivity : AppCompatActivity() {
    private lateinit var binding: ActivityConfigBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityConfigBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val prefs = PreferenceManager.getDefaultSharedPreferences(this)
        val defaultUrl = getString(R.string.default_manifest_url)
        val stored = prefs.getString("manifest_url", null)?.trim().orEmpty()
        if (stored.isEmpty()) {
            prefs.edit().putString("manifest_url", defaultUrl).apply()
            binding.etManifestUrl.setText(defaultUrl)
        } else {
            binding.etManifestUrl.setText(stored)
        }

        binding.btnSave.setOnClickListener {
            val value = binding.etManifestUrl.text.toString().trim().ifEmpty { defaultUrl }
            prefs.edit().putString("manifest_url", value).apply()
            binding.etManifestUrl.setText(value)
            Toast.makeText(this, "Saved", Toast.LENGTH_SHORT).show()
        }
    }
}
