package com.fitus.android.core.network;

import com.fitus.android.BuildConfig;
import com.fitus.android.core.api.FitUsApi;
import com.fitus.android.core.storage.SecureTokenStore;
import java.util.concurrent.TimeUnit;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.logging.HttpLoggingInterceptor;
import retrofit2.Retrofit;
import retrofit2.converter.gson.GsonConverterFactory;

public final class ApiClient {

    private static FitUsApi apiInstance;

    private ApiClient() {}

    public static synchronized void init(SecureTokenStore tokenStore) {
        OkHttpClient.Builder builder = new OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(60, TimeUnit.SECONDS)
                .writeTimeout(30, TimeUnit.SECONDS)
                .addInterceptor(chain -> {
                    Request original = chain.request();
                    Request.Builder reqBuilder = original.newBuilder()
                            .header("X-Requested-With", "fitus-android")
                            .header("X-Client-Type", "android");
                    String access = tokenStore.getAccessToken();
                    if (access != null && !access.isEmpty()) {
                        reqBuilder.header("Authorization", "Bearer " + access);
                    }
                    String refreshCookie = tokenStore.getRefreshCookie();
                    if (refreshCookie != null && !refreshCookie.isEmpty()) {
                        reqBuilder.header("Cookie", refreshCookie);
                    }
                    Response resp = chain.proceed(reqBuilder.build());
                    String setCookie = resp.header("Set-Cookie");
                    if (setCookie != null && setCookie.startsWith("fitus_refresh=")) {
                        String cookiePair = setCookie.split(";", 2)[0];
                        tokenStore.setRefreshCookie(cookiePair);
                    }
                    return resp;
                });

        if (BuildConfig.DEBUG) {
            HttpLoggingInterceptor logging = new HttpLoggingInterceptor();
            logging.setLevel(HttpLoggingInterceptor.Level.BASIC);
            builder.addInterceptor(logging);
        }

        Retrofit retrofit = new Retrofit.Builder()
                .baseUrl(BuildConfig.API_BASE_URL)
                .client(builder.build())
                .addConverterFactory(GsonConverterFactory.create())
                .build();

        apiInstance = retrofit.create(FitUsApi.class);
    }

    public static FitUsApi api() {
        if (apiInstance == null) {
            throw new IllegalStateException("ApiClient.init() must be called in Application.onCreate().");
        }
        return apiInstance;
    }
}
