package com.fitus.android.core.storage;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import java.io.IOException;
import java.security.GeneralSecurityException;

/**
 * Holds short-lived JWT access tokens strictly in memory.
 * Optional session metadata / display info uses Android Keystore-backed EncryptedSharedPreferences.
 * Never falls back to plain SharedPreferences for sensitive credentials.
 */
public class SecureTokenStore {

    private static final String PREF_FILE = "fitus_secure_prefs";
    private static final String KEY_REFRESH_COOKIE = "refresh_cookie";
    private static final String KEY_DISPLAY_NAME = "display_name";

    private volatile String accessToken;
    private final SharedPreferences encryptedPrefs;

    public SecureTokenStore(Context context) {
        try {
            MasterKey masterKey = new MasterKey.Builder(context)
                    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                    .build();
            this.encryptedPrefs = EncryptedSharedPreferences.create(
                    context,
                    PREF_FILE,
                    masterKey,
                    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            );
        } catch (GeneralSecurityException | IOException ex) {
            throw new IllegalStateException("Android Keystore secure storage unavailable.", ex);
        }
    }

    public String getAccessToken() {
        return accessToken;
    }

    public void setAccessToken(String token) {
        this.accessToken = token;
    }

    public String getRefreshCookie() {
        return encryptedPrefs.getString(KEY_REFRESH_COOKIE, null);
    }

    public void setRefreshCookie(String cookie) {
        encryptedPrefs.edit().putString(KEY_REFRESH_COOKIE, cookie).apply();
    }

    public String getDisplayName() {
        return encryptedPrefs.getString(KEY_DISPLAY_NAME, "Athlete");
    }

    public void setDisplayName(String displayName) {
        encryptedPrefs.edit().putString(KEY_DISPLAY_NAME, displayName).apply();
    }

    public void clearAll() {
        this.accessToken = null;
        encryptedPrefs.edit().clear().apply();
    }
}
