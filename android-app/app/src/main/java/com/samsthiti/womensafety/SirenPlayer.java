package com.samsthiti.womensafety;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;

public class SirenPlayer {
    private volatile boolean playing = false;
    private Thread audioThread;

    public boolean isPlaying() {
        return playing;
    }

    public synchronized void start() {
        if (playing) return;
        playing = true;
        audioThread = new Thread(() -> {
            final int sampleRate = 22050;
            final int bufferSize = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
            );
            AudioTrack track = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ALARM)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build())
                    .setAudioFormat(new AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build())
                    .setBufferSizeInBytes(Math.max(bufferSize, 2048))
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build();

            short[] samples = new short[1024];
            double phase = 0.0;
            double sweep = 0.0;
            track.play();

            try {
                while (playing) {
                    for (int i = 0; i < samples.length; i++) {
                        sweep += 0.00018;
                        double freq = 900.0 + 360.0 * Math.sin(sweep * Math.PI * 2.0);
                        phase += (2.0 * Math.PI * freq) / sampleRate;
                        samples[i] = (short) (Math.sin(phase) * 28000);
                    }
                    track.write(samples, 0, samples.length);
                }
            } finally {
                try {
                    track.stop();
                    track.release();
                } catch (Exception ignored) {
                }
            }
        });
        audioThread.start();
    }

    public synchronized void stop() {
        playing = false;
        if (audioThread != null) {
            try {
                audioThread.join(250);
            } catch (InterruptedException ignored) {
            }
            audioThread = null;
        }
    }
}
