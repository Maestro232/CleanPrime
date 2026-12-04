package com.hession.cleanprime

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import com.hession.cleanprime.databinding.ActivityMainBinding
import com.hession.cleanprime.ui.ConfigActivity
import com.hession.cleanprime.ui.WatchActivity

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.btnConfig.setOnClickListener {
            startActivity(Intent(this, ConfigActivity::class.java))
        }
        binding.btnWatch.setOnClickListener {
            startActivity(Intent(this, WatchActivity::class.java))
        }
    }
}
