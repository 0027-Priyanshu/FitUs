package com.fitus.android;

import android.app.Application;
import com.fitus.android.core.network.ApiClient;
import com.fitus.android.core.offline.WorkoutDraftDb;
import com.fitus.android.core.storage.SecureTokenStore;

public class FitUsApp extends Application {

    private SecureTokenStore tokenStore;
    private WorkoutDraftDb draftDb;

    @Override
    public void onCreate() {
        super.onCreate();
        tokenStore = new SecureTokenStore(this);
        draftDb = new WorkoutDraftDb(this);
        ApiClient.init(tokenStore);
    }

    public SecureTokenStore getTokenStore() {
        return tokenStore;
    }

    public WorkoutDraftDb getDraftDb() {
        return draftDb;
    }
}
