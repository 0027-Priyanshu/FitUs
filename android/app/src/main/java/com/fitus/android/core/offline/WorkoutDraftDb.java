package com.fitus.android.core.offline;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.util.ArrayList;
import java.util.List;

/**
 * Local SQLite queue for offline workout set mutations.
 * Never stores access tokens, refresh tokens, or account credentials.
 */
public class WorkoutDraftDb extends SQLiteOpenHelper {

    private static final String DB_NAME = "fitus_workout_drafts.db";
    private static final int DB_VERSION = 1;
    private static final String TABLE = "pending_sets";

    public static class PendingSet {
        public final String sessionId;
        public final String setId;
        public final String payloadJson;
        public final long updatedAt;

        public PendingSet(String sessionId, String setId, String payloadJson, long updatedAt) {
            this.sessionId = sessionId;
            this.setId = setId;
            this.payloadJson = payloadJson;
            this.updatedAt = updatedAt;
        }
    }

    public WorkoutDraftDb(Context context) {
        super(context, DB_NAME, null, DB_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE " + TABLE + " ("
                + "draft_key TEXT PRIMARY KEY,"
                + "session_id TEXT NOT NULL,"
                + "set_id TEXT NOT NULL,"
                + "payload_json TEXT NOT NULL,"
                + "updated_at INTEGER NOT NULL"
                + ")");
        db.execSQL("CREATE INDEX idx_pending_sets_session ON " + TABLE + "(session_id)");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        db.execSQL("DROP TABLE IF EXISTS " + TABLE);
        onCreate(db);
    }

    public void savePendingSet(String sessionId, String setId, String payloadJson) {
        ContentValues cv = new ContentValues();
        cv.put("draft_key", sessionId + ":" + setId);
        cv.put("session_id", sessionId);
        cv.put("set_id", setId);
        cv.put("payload_json", payloadJson);
        cv.put("updated_at", System.currentTimeMillis());
        getWritableDatabase().insertWithOnConflict(TABLE, null, cv, SQLiteDatabase.CONFLICT_REPLACE);
    }

    public void removePendingSet(String sessionId, String setId) {
        getWritableDatabase().delete(TABLE, "draft_key = ?", new String[]{sessionId + ":" + setId});
    }

    public List<PendingSet> listPendingSets(String sessionId) {
        List<PendingSet> items = new ArrayList<>();
        try (Cursor c = getReadableDatabase().query(
                TABLE,
                new String[]{"session_id", "set_id", "payload_json", "updated_at"},
                "session_id = ?",
                new String[]{sessionId},
                null, null, "updated_at ASC"
        )) {
            while (c.moveToNext()) {
                items.add(new PendingSet(c.getString(0), c.getString(1), c.getString(2), c.getLong(3)));
            }
        }
        return items;
    }

    public void clearSession(String sessionId) {
        getWritableDatabase().delete(TABLE, "session_id = ?", new String[]{sessionId});
    }
}
