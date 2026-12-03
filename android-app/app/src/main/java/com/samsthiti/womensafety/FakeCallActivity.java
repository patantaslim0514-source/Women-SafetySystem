package com.samsthiti.womensafety;

import android.app.Activity;
import android.content.Context;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import java.util.Locale;

public class FakeCallActivity extends Activity {
    private Ringtone ringtone;
    private Vibrator vibrator;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private int secondsElapsed = 0;
    private Runnable timerTask;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_fake_call);

        String caller = getIntent().getStringExtra("caller_name");
        if (caller == null || caller.trim().isEmpty()) {
            caller = "Dad";
        }

        TextView tvCaller = findViewById(R.id.tvFcCaller);
        TextView tvState = findViewById(R.id.tvFcState);
        TextView tvTimer = findViewById(R.id.tvFcTimer);
        Button btnDecline = findViewById(R.id.btnFcDecline);
        Button btnAnswer = findViewById(R.id.btnFcAnswer);
        Button btnEnd = findViewById(R.id.btnFcEnd);

        tvCaller.setText(caller);
        startRingAndVibration();

        btnDecline.setOnClickListener(v -> finish());
        btnEnd.setOnClickListener(v -> finish());

        btnAnswer.setOnClickListener(v -> {
            stopRingAndVibration();
            tvState.setText("CONNECTED");
            btnDecline.setVisibility(View.GONE);
            btnAnswer.setVisibility(View.GONE);
            btnEnd.setVisibility(View.VISIBLE);
            tvTimer.setVisibility(View.VISIBLE);

            timerTask = new Runnable() {
                @Override
                public void run() {
                    int mm = secondsElapsed / 60;
                    int ss = secondsElapsed % 60;
                    tvTimer.setText(String.format(Locale.US, "%02d:%02d", mm, ss));
                    secondsElapsed++;
                    handler.postDelayed(this, 1000);
                }
            };
            handler.post(timerTask);
        });
    }

    private void startRingAndVibration() {
        try {
            Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            ringtone = RingtoneManager.getRingtone(getApplicationContext(), uri);
            if (ringtone != null) {
                ringtone.play();
            }
        } catch (Exception ignored) {
        }

        try {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = {0, 500, 400, 500};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    vibrator.vibrate(pattern, 0);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void stopRingAndVibration() {
        if (ringtone != null && ringtone.isPlaying()) {
            ringtone.stop();
        }
        if (vibrator != null) {
            vibrator.cancel();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        stopRingAndVibration();
        if (timerTask != null) {
            handler.removeCallbacks(timerTask);
        }
    }
}
