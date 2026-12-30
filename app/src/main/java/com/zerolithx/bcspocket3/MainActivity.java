package com.zerolithx.bcspocket3;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.*;
import android.text.*;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.OvershootInterpolator;
import android.widget.*;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;

public class MainActivity extends Activity {
    // ---------- data ----------
    static class Q { int id, answer; String exam, subject, chapter, q, hint; String[] options; }
    final List<Q> all = new ArrayList<>();
    final Map<String, List<Q>> bySubject = new LinkedHashMap<>();
    final Map<String, List<Q>> byExam = new LinkedHashMap<>();
    SharedPreferences sp;
    boolean dark = true;
    Typeface fReg, fMed, fSemi, fExtra, bMed, bBold, bExtra;
    TextView wrongBadge;

    // ---------- ui roots ----------
    FrameLayout content;
    LinearLayout navBar;
    View navPill;
    final List<LinearLayout> navItems = new ArrayList<>();
    final List<IconView> navIcons = new ArrayList<>(); final List<TextView> navLabels = new ArrayList<>();
    int navIndex = 0;
    final String[] NAV = {"Subjects", "Years", "Mixed", "Wrong", "History", "Search"};
    final String[] NAV_ICON = {"book", "calendar", "shuffle", "notebook", "history", "search"};

    // ---------- exam state ----------
    List<Q> examQs; int[] chosen; long deadline, examStart; String examTitle;
    Handler handler = new Handler(); Runnable ticker; TextView timerTv, answeredTv;
    boolean submitted;

    // colors
    int bg() { return dark ? Color.parseColor("#17131F") : Color.parseColor("#F7F7F4"); }
    int card() { return dark ? Color.parseColor("#211A33") : Color.WHITE; }
    int border() { return dark ? Color.parseColor("#3A2F52") : Color.parseColor("#E3E0EA"); }
    int card2() { return dark ? Color.parseColor("#2E2447") : Color.parseColor("#EEEEF2"); }
    int text() { return dark ? Color.parseColor("#F3EFFC") : Color.parseColor("#1A1A22"); }
    int sub() { return dark ? Color.parseColor("#B7AAD4") : Color.parseColor("#6B6B78"); }
    int accent() { return dark ? Color.parseColor("#C9B8FF") : Color.parseColor("#5B4BC4"); }
    int onAccent() { return dark ? Color.parseColor("#241A45") : Color.WHITE; }

    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    GradientDrawable round(int color, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color); g.setCornerRadius(dp(radius)); return g;
    }
    GradientDrawable roundS(int color, int radius, int stroke) {
        GradientDrawable g = round(color, radius);
        g.setStroke(dp(1), stroke); return g;
    }
    TextView tv(String s, int size, int color, boolean bold) { return tvW(s, size, color, bold ? 2 : 0); }
    TextView tvW(String s, int size, int color, int w) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(size); t.setTextColor(color);
        boolean bn = s != null && s.chars().anyMatch(c -> c >= 0x0980 && c <= 0x09FF);
        t.setTypeface(bn ? (w >= 3 ? bExtra : w == 2 ? bBold : bMed)
                         : (w == 3 ? fExtra : w == 2 ? fSemi : w == 1 ? fMed : fReg));
        t.setLetterSpacing(w >= 2 ? -0.015f : 0f);
        t.setLineSpacing(0, 1.18f);
        return t;
    }
    LinearLayout col() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    LinearLayout row() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    LinearLayout.LayoutParams lpM(int w, int h, int m) { LinearLayout.LayoutParams p = lp(w, h); p.setMargins(m, m, m, m); return p; }

    Button btn(String s, int bgC, int fgC) {
        Button b = new Button(this);
        b.setText(s); b.setTextColor(fgC); b.setTextSize(15); b.setAllCaps(false);
        b.setTypeface(fSemi); b.setBackground(round(bgC, 99));
        b.setPadding(dp(18), dp(10), dp(18), dp(10)); return b;
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("bcs", MODE_PRIVATE);
        dark = sp.getBoolean("dark", true);
        try {
            fReg = Typeface.createFromAsset(getAssets(), "fonts/NotoSans-Regular.ttf");
            fMed = Typeface.createFromAsset(getAssets(), "fonts/NotoSans-Medium.ttf");
            fSemi = Typeface.createFromAsset(getAssets(), "fonts/NotoSans-SemiBold.ttf");
            fExtra = Typeface.createFromAsset(getAssets(), "fonts/NotoSans-ExtraBold.ttf");
            bMed = Typeface.createFromAsset(getAssets(), "fonts/BalooDa2-Medium.ttf");
            bBold = Typeface.createFromAsset(getAssets(), "fonts/BalooDa2-Bold.ttf");
            bExtra = Typeface.createFromAsset(getAssets(), "fonts/BalooDa2-ExtraBold.ttf");
        } catch (Exception e) { fReg = fMed = fSemi = fExtra = bMed = bBold = bExtra = Typeface.DEFAULT; }
        loadQuestions();
        buildShell();
        showHome();
    }

    void loadQuestions() {
        try {
            InputStream in = getAssets().open("questions.json");
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[65536]; int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            JSONArray arr = new JSONArray(new String(o.toByteArray(), StandardCharsets.UTF_8));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject j = arr.getJSONObject(i); Q q = new Q();
                q.id = j.getInt("id"); q.exam = j.getString("exam");
                q.subject = j.getString("subject"); q.chapter = j.getString("chapter");
                q.q = j.getString("q"); q.answer = j.getInt("answer");
                q.hint = j.optString("hint", "");
                JSONArray op = j.getJSONArray("options");
                q.options = new String[op.length()];
                for (int k = 0; k < op.length(); k++) q.options[k] = op.getString(k);
                all.add(q);
                bySubject.computeIfAbsent(q.subject, k -> new ArrayList<>()).add(q);
                byExam.computeIfAbsent(q.exam, k -> new ArrayList<>()).add(q);
            }
        } catch (Exception e) { Toast.makeText(this, "Data load failed", Toast.LENGTH_LONG).show(); }
    }

    // ---------- shell + animated bottom nav ----------
    void buildShell() {
        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(bg());
        content = new FrameLayout(this);
        root.addView(content, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        FrameLayout navWrap = new FrameLayout(this);
        navWrap.setPadding(dp(14), dp(6), dp(14), dp(12));
        FrameLayout navBox = new FrameLayout(this);
        navBox.setBackground(roundS(dark ? Color.parseColor("#1E1830") : Color.WHITE, 40, border()));
        navPill = new View(this);
        navPill.setBackground(round(dark ? Color.parseColor("#3A2C5E") : Color.parseColor("#E7E0FF"), 32));
        navBox.addView(navPill, new FrameLayout.LayoutParams(dp(60), dp(64)));
        ((FrameLayout.LayoutParams) navPill.getLayoutParams()).setMargins(dp(4), dp(6), 0, dp(6));

        navBar = row();
        navItems.clear(); navIcons.clear(); navLabels.clear();
        for (int i = 0; i < NAV.length; i++) {
            final int idx = i;
            FrameLayout holder = new FrameLayout(this);
            LinearLayout item = col(); item.setGravity(Gravity.CENTER);
            item.setPadding(0, dp(9), 0, dp(9));
            boolean center = i == 2;
            IconView icon = new IconView(this, NAV_ICON[i],
                center ? Color.parseColor("#2A1E52") : (i == navIndex ? text() : sub()));
            int isz = center ? 26 : 23;
            LinearLayout.LayoutParams ip = lp(dp(isz), dp(isz)); ip.gravity = Gravity.CENTER_HORIZONTAL;
            if (center) {
                FrameLayout circle = new FrameLayout(this);
                circle.setBackground(round(Color.parseColor("#C9B8FF"), 99));
                FrameLayout.LayoutParams cp = new FrameLayout.LayoutParams(dp(58), dp(58));
                cp.gravity = Gravity.CENTER; circle.setLayoutParams(cp);
                FrameLayout.LayoutParams iip = new FrameLayout.LayoutParams(dp(26), dp(26));
                iip.gravity = Gravity.CENTER; circle.addView(icon, iip);
                item.addView(circle);
            } else item.addView(icon, ip);
            TextView label = tvW(center ? "" : NAV[i], 12, i == navIndex ? text() : sub(), 2);
            label.setGravity(Gravity.CENTER);
            if (!center) item.addView(label);
            item.setOnClickListener(v -> selectNav(idx, true));
            holder.addView(item, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            if (i == 3) {
                wrongBadge = tvW("", 10, Color.WHITE, 3);
                wrongBadge.setGravity(Gravity.CENTER);
                wrongBadge.setBackground(round(Color.parseColor("#FF7A7A"), 99));
                FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(dp(19), dp(19));
                bp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
                bp.setMargins(dp(24), dp(3), 0, 0);
                holder.addView(wrongBadge, bp);
            }
            navBar.addView(holder, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
            ((LinearLayout.LayoutParams) holder.getLayoutParams()).weight = 1;
            navItems.add(item); navIcons.add(icon); navLabels.add(label);
        }
        updateBadge();
        navBox.addView(navBar, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        navWrap.addView(navBox, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        FrameLayout.LayoutParams navLp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        navLp.gravity = Gravity.BOTTOM;
        root.addView(navWrap, navLp);
        navWrap.bringToFront();
        setContentView(root);
        navBox.post(() -> movePill(navIndex, false));
    }

    void movePill(int idx, boolean animate) {
        if (navItems.isEmpty() || navItems.get(0).getWidth() == 0) return;
        int w = navItems.get(0).getWidth();
        ViewGroup.LayoutParams p = navPill.getLayoutParams();
        p.width = w - dp(10); navPill.setLayoutParams(p);
        float target = idx * w;
        navPill.animate().alpha(idx == 2 ? 0f : 1f).setDuration(200).start();
        if (animate) navPill.animate().translationX(target).setDuration(420)
            .setInterpolator(new OvershootInterpolator(1.4f)).start();
        else navPill.setTranslationX(target);
    }

    void selectNav(int idx, boolean navigate) {
        navIndex = idx;
        movePill(idx, true);
        for (int i = 0; i < NAV.length; i++) {
            boolean sel = i == idx;
            if (i != 2) navIcons.get(i).setColor(sel ? text() : sub());
            navLabels.get(i).setTextColor(sel ? text() : sub());
            navLabels.get(i).animate().alpha(sel ? 1f : 0.55f).setDuration(250).start();
            if (sel) { // spring icon scale
                navIcons.get(i).setScaleX(0.6f); navIcons.get(i).setScaleY(0.6f);
                navIcons.get(i).animate().scaleX(1.18f).scaleY(1.18f).setDuration(300)
                    .setInterpolator(new OvershootInterpolator(3f)).withEndAction(() ->
                        navIcons.get(idx).animate().scaleX(1f).scaleY(1f).setDuration(150).start()).start();
            } else {
                navIcons.get(i).animate().scaleX(1f).scaleY(1f).setDuration(150).start();
            }
        }
        if (!navigate) return;
        stopTicker();
        if (idx == 0) showHome();
        else if (idx == 1) showYears();
        else if (idx == 2) showSetup("Mixed Quiz — 52nd Pattern", mixedPool());
        else if (idx == 3) showWrong();
        else if (idx == 4) showHistory();
        else showSearch();
    }

    void updateBadge() {
        if (wrongBadge == null) return;
        int n = wrongIds().size();
        wrongBadge.setText(String.valueOf(n));
        wrongBadge.setVisibility(n > 0 ? View.VISIBLE : View.GONE);
    }
    void setScreen(View v) {
        content.removeAllViews();
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(bg());
        sv.setClipToPadding(false);
        sv.setPadding(0, 0, 0, dp(112));
        sv.addView(v);
        content.addView(sv, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    LinearLayout page() {
        LinearLayout p = col(); p.setPadding(dp(16), dp(12), dp(16), dp(24));
        return p;
    }

    LinearLayout header(String small, String big) {
        LinearLayout h = col();
        LinearLayout top = row();
        TextView t = tvW(small, 15, accent(), 2);
        top.addView(t, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
        ((LinearLayout.LayoutParams) t.getLayoutParams()).weight = 1;
        Button theme = btn(dark ? "☀  Light" : "☾  Dark", dark ? Color.parseColor("#241C3A") : Color.WHITE, text());
        theme.setTextSize(14); theme.setBackground(roundS(dark ? Color.parseColor("#241C3A") : Color.WHITE, 99, border()));
        theme.setPadding(dp(16), dp(7), dp(16), dp(7));
        theme.setOnClickListener(v -> {
            dark = !dark; sp.edit().putBoolean("dark", dark).apply();
            buildShell(); selectNav(navIndex, true);
        });
        top.addView(theme);
        h.addView(top);
        TextView b = tvW(big, 38, text(), 3);
        b.setLetterSpacing(-0.03f); b.setLineSpacing(0, 1.02f);
        b.setPadding(0, dp(10), 0, dp(6));
        h.addView(b);
        return h;
    }

    // ---------- home / subjects ----------
    void showHome() {
        LinearLayout p = page();
        p.addView(header("✦ BCS Preliminary · 10th–50th", "Ready for\ntoday's quiz?"));
        TextView intro = tvW("5,342 previous-year questions. Pick 10–50, all on one timed page — answers + analysis after you submit.", 17, sub(), 0);
        intro.setLineSpacing(0, 1.3f); p.addView(intro);
        int answered0 = sp.getInt("answered", 0);
        if (answered0 > 0) {
            TextView cov = tvW("", 15, sub(), 0);
            cov.setPadding(0, dp(14), 0, 0);
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH).format(new Date());
            boolean doneToday = sp.getStringSet("days", new HashSet<>()).contains(today);
            cov.setText("Covered " + Math.min(answered0, all.size()) + " / 5,342 · practiced "
                + practicedLast7() + " of last 7 days"
                + (doneToday ? "\nDone for today ✓ — extra practice is optional." : ""));
            p.addView(cov);
        }

        LinearLayout stats = row(); stats.setPadding(0, dp(18), 0, dp(2));
        int wrongCount = wrongIds().size();
        int answered = sp.getInt("answered", 0), correct = sp.getInt("correct", 0);
        String acc = answered == 0 ? "—" : Math.round(100f * correct / answered) + "%";
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH).format(new Date());
        boolean doneToday = sp.getStringSet("days", new HashSet<>()).contains(today);
        stats.addView(statCard("flame", String.valueOf(streak()),
            "day streak" + (doneToday ? " ·\ndone today ✓" : ""), "#FCE7BC", "#6B4A00"));
        stats.addView(statCard("target", acc, "accuracy · " + answered + "\nanswered", "#D2F4DC", "#14532D"));
        LinearLayout wc = statCard("notebook", String.valueOf(wrongCount), "wrong\nnotebook →", "#FFDCE5", "#7A1030");
        wc.setOnClickListener(v -> selectNav(3, true));
        stats.addView(wc);
        p.addView(stats);

        // mixed card — gradient, yellow shuffle circle, translucent pill
        LinearLayout mixed = row();
        GradientDrawable grad = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            dark ? new int[]{Color.parseColor("#2E2A72"), Color.parseColor("#3B2A6B"), Color.parseColor("#6B4A5E")}
                 : new int[]{Color.parseColor("#5B4BC4"), Color.parseColor("#7A5BC7"), Color.parseColor("#B06A7A")});
        grad.setCornerRadius(dp(32));
        mixed.setBackground(grad);
        mixed.setPadding(dp(16), dp(20), dp(14), dp(20)); mixed.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams mp = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        mp.setMargins(0, dp(14), 0, 0); mixed.setLayoutParams(mp);
        FrameLayout yCircle = new FrameLayout(this);
        yCircle.setBackground(round(Color.parseColor("#FFC24B"), 99));
        IconView shIcon = new IconView(this, "shuffle", Color.parseColor("#3A2A00"));
        FrameLayout.LayoutParams sip = new FrameLayout.LayoutParams(dp(30), dp(30));
        sip.gravity = Gravity.CENTER; yCircle.addView(shIcon, sip);
        mixed.addView(yCircle, lp(dp(60), dp(60)));
        LinearLayout mText = col(); mText.setPadding(dp(12), 0, dp(6), 0); mText.setMinimumWidth(dp(132));
        TextView mt = tvW("Mixed Quiz —\n52nd Pattern", 22, Color.WHITE, 3); mt.setMaxLines(2); mt.setSingleLine(false);
        mt.setLetterSpacing(-0.02f); mt.setLineSpacing(0, 1.08f);
        mText.addView(mt);
        TextView ms = tvW("বাংলা · English ·\nবাংলাদেশ ·\nআন্তর্জাতিক · গণিত", 14, Color.parseColor("#D9D2F5"), 0);
        ms.setPadding(0, dp(6), 0, 0); mText.addView(ms);
        mixed.addView(mText, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
        ((LinearLayout.LayoutParams) mText.getLayoutParams()).weight = 1;
        Button play = btn("▷ 10–50 Q", Color.parseColor("#4A4266"), Color.WHITE);
        play.setTextSize(13); play.setSingleLine(true);
        play.setPadding(dp(10), dp(8), dp(10), dp(8)); play.setMinWidth(0); play.setMinimumWidth(0);
        mixed.addView(play);
        mixed.setOnClickListener(v -> showSetup("Mixed Quiz — 52nd Pattern", mixedPool()));
        play.setOnClickListener(v -> showSetup("Mixed Quiz — 52nd Pattern", mixedPool()));
        p.addView(mixed);

        // weekly card
        LinearLayout weekly = row();
        weekly.setBackground(roundS(card(), 32, border()));
        weekly.setPadding(dp(18), dp(18), dp(14), dp(18));
        LinearLayout.LayoutParams wp = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wp.setMargins(0, dp(14), 0, 0); weekly.setLayoutParams(wp);
        FrameLayout tCircle = new FrameLayout(this);
        tCircle.setBackground(round(dark ? Color.parseColor("#342A55") : Color.parseColor("#E7E0FF"), 99));
        IconView trophy = new IconView(this, "trophy", accent());
        FrameLayout.LayoutParams tip = new FrameLayout.LayoutParams(dp(28), dp(28));
        tip.gravity = Gravity.CENTER; tCircle.addView(trophy, tip);
        weekly.addView(tCircle, lp(dp(58), dp(58)));
        LinearLayout wText = col(); wText.setPadding(dp(16), 0, dp(6), 0);
        wText.addView(tvW("Weekly Model Test", 20, text(), 3));
        wText.addView(tvW("50 mixed questions · 30:00 · 52nd\npattern", 15, sub(), 0));
        weekly.addView(wText, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
        ((LinearLayout.LayoutParams) wText.getLayoutParams()).weight = 1;
        weekly.addView(tvW("›", 28, sub(), 1));
        weekly.setOnClickListener(v -> startExam("Weekly Model Test", pick(mixedPool(), 50)));
        p.addView(weekly);

        // segmented Subjects | Year-wise Sets
        LinearLayout seg = row();
        seg.setBackground(roundS(card(), 99, border()));
        seg.setPadding(dp(5), dp(5), dp(5), dp(5));
        LinearLayout.LayoutParams sgp = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sgp.setMargins(0, dp(16), 0, 0); seg.setLayoutParams(sgp);
        TextView segA = tvW("Subjects", 16, Color.parseColor("#2A1E52"), 2);
        segA.setGravity(Gravity.CENTER); segA.setBackground(round(Color.parseColor("#C9B8FF"), 99));
        segA.setPadding(0, dp(13), 0, dp(13));
        seg.addView(segA, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
        ((LinearLayout.LayoutParams) segA.getLayoutParams()).weight = 1;
        TextView segB = tvW("Year-wise Sets", 16, sub(), 2);
        segB.setGravity(Gravity.CENTER); segB.setPadding(0, dp(13), 0, dp(13));
        segB.setOnClickListener(v -> selectNav(1, true));
        seg.addView(segB, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
        ((LinearLayout.LayoutParams) segB.getLayoutParams()).weight = 1;
        p.addView(seg);

        TextView sh = tvW("Subjects", 24, text(), 3);
        sh.setPadding(0, dp(22), 0, dp(4)); p.addView(sh);
        for (Map.Entry<String, List<Q>> e : bySubject.entrySet()) {
            LinearLayout c = listCard(e.getKey(), e.getValue().size() + " questions  ›");
            c.setOnClickListener(v -> showTopics(e.getKey()));
            p.addView(c);
        }
        p.addView(tv("\nAnswers are third-party, not an official BPSC key.", 12, sub(), false));
        setScreen(p);
        updateBadge();
    }

    int practicedLast7() {
        Set<String> days = sp.getStringSet("days", new HashSet<>());
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH);
        Calendar cal = Calendar.getInstance(); int n = 0;
        for (int i = 0; i < 7; i++) {
            if (days.contains(f.format(cal.getTime()))) n++;
            cal.add(Calendar.DAY_OF_YEAR, -1);
        }
        return n;
    }

    LinearLayout statCard(String icon, String big, String small, String bgHex, String fgHex) {
        LinearLayout c = col();
        c.setBackground(round(Color.parseColor(bgHex), 28));
        c.setPadding(dp(14), dp(14), dp(8), dp(14));
        LinearLayout.LayoutParams p = lp(0, dp(108));
        p.weight = 1; p.setMargins(dp(4), 0, dp(4), 0); c.setLayoutParams(p);
        LinearLayout top = row();
        top.addView(new IconView(this, icon, Color.parseColor(fgHex)), lp(dp(26), dp(26)));
        TextView n = tvW(" " + big, 27, Color.parseColor(fgHex), 3);
        top.addView(n);
        c.addView(top);
        TextView lab = tvW(small, 14, Color.parseColor(fgHex), 1);
        lab.setPadding(0, dp(7), 0, 0); lab.setLineSpacing(0, 1.25f);
        c.addView(lab);
        return c;
    }

    LinearLayout listCard(String title, String subtitle) {
        LinearLayout c = col();
        c.setBackground(roundS(card(), 28, border()));
        c.setPadding(dp(20), dp(17), dp(20), dp(17));
        LinearLayout.LayoutParams p = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.setMargins(0, dp(10), 0, 0); c.setLayoutParams(p);
        c.addView(tvW(title, 17, text(), 2));
        TextView st = tvW(subtitle, 14, sub(), 0); st.setPadding(0, dp(3), 0, 0); c.addView(st);
        return c;
    }

    void showTopics(String subject) {
        LinearLayout p = page();
        p.addView(backBtn(() -> showHome()));
        p.addView(header(subject, "Topics"));
        Map<String, List<Q>> topics = new LinkedHashMap<>();
        for (Q q : bySubject.get(subject)) topics.computeIfAbsent(q.chapter, k -> new ArrayList<>()).add(q);
        LinearLayout allC = listCard("All Topics", bySubject.get(subject).size() + " questions  ›");
        allC.setOnClickListener(v -> showSetup(subject, bySubject.get(subject)));
        p.addView(allC);
        List<Map.Entry<String, List<Q>>> list = new ArrayList<>(topics.entrySet());
        list.sort((a, b) -> b.getValue().size() - a.getValue().size());
        for (Map.Entry<String, List<Q>> e : list) {
            LinearLayout c = listCard(e.getKey(), e.getValue().size() + " questions  ›");
            c.setOnClickListener(v -> showSetup(e.getKey(), e.getValue()));
            p.addView(c);
        }
        setScreen(p);
    }

    Button backBtn(Runnable r) {
        Button b = btn("‹ Back", card2(), text()); b.setTextSize(13);
        b.setOnClickListener(v -> r.run());
        LinearLayout.LayoutParams p = lp(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.setMargins(0, 0, 0, dp(10)); b.setLayoutParams(p);
        return b;
    }

    void showYears() {
        LinearLayout p = page();
        p.addView(header("Preliminary full sets", "Year-wise Sets"));
        List<String> exams = new ArrayList<>(byExam.keySet());
        exams.sort(Comparator.comparingInt(s -> Integer.parseInt(s.replaceAll("\\D", ""))));
        for (String ex : exams) {
            int n = byExam.get(ex).size();
            LinearLayout c = listCard(ex.replace("TH", "th").replace("ST", "st").replace("ND", "nd").replace("RD", "rd") + " BCS",
                n + " questions · " + fmtTime(n * 36) + "  ›");
            c.setOnClickListener(v -> {
                List<Q> qs = new ArrayList<>(byExam.get(ex));
                startExam(ex + " BCS — Full Set", qs);
            });
            p.addView(c);
        }
        setScreen(p);
    }

    List<Q> mixedPool() {
        String[] keys = {"বাংলা ভাষা ও সাহিত্য", "English Language & Literature", "বাংলাদেশ বিষয়াবলি", "আন্তর্জাতিক বিষয়াবলি", "গাণিতিক যুক্তি"};
        List<Q> pool = new ArrayList<>();
        for (String k : keys) if (bySubject.containsKey(k)) pool.addAll(bySubject.get(k));
        return pool;
    }

    List<Q> pick(List<Q> pool, int n) {
        List<Q> copy = new ArrayList<>(pool);
        Collections.shuffle(copy);
        return new ArrayList<>(copy.subList(0, Math.min(n, copy.size())));
    }

    void showSetup(String title, List<Q> pool) {
        LinearLayout p = page();
        p.addView(backBtn(() -> selectNav(navIndex, true)));
        p.addView(header(title, "How many questions?"));
        p.addView(tv(pool.size() + " questions available · shuffled · one page\nCorrect +1 · Wrong −0.5 · Skip 0 · 36 seconds per question", 14, sub(), false));
        int[] counts = {10, 15, 20, 30, 50};
        for (int n : counts) {
            if (n > pool.size()) continue;
            LinearLayout c = listCard(n + " questions", fmtTime(n * 36) + "  ›");
            c.setOnClickListener(v -> startExam(title, pick(pool, n)));
            p.addView(c);
        }
        if (pool.size() < 10) {
            LinearLayout c = listCard("All " + pool.size() + " questions", fmtTime(pool.size() * 36) + "  ›");
            c.setOnClickListener(v -> startExam(title, pick(pool, pool.size())));
            p.addView(c);
        }
        setScreen(p);
    }

    // ---------- exam ----------
    void startExam(String title, List<Q> qs) {
        examTitle = title; examQs = qs;
        chosen = new int[qs.size()]; Arrays.fill(chosen, -1);
        submitted = false;
        examStart = System.currentTimeMillis();
        deadline = examStart + qs.size() * 36_000L;

        LinearLayout root = col(); root.setBackgroundColor(bg());
        LinearLayout head = row();
        head.setPadding(dp(16), dp(12), dp(16), dp(12));
        head.setBackgroundColor(card());
        LinearLayout ht = col();
        ht.addView(tv(title, 15, text(), true));
        answeredTv = tv("0/" + qs.size() + " answered", 12, sub(), false);
        ht.addView(answeredTv);
        head.addView(ht, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
        ((LinearLayout.LayoutParams) ht.getLayoutParams()).weight = 1;
        timerTv = tv(fmtTime(qs.size() * 36), 17, text(), true);
        timerTv.setPadding(dp(10), 0, dp(12), 0);
        head.addView(timerTv);
        Button submit = btn("Submit", Color.parseColor("#00A651"), Color.WHITE);
        submit.setOnClickListener(v -> confirmSubmit());
        head.addView(submit);
        root.addView(head);

        ScrollView sv = new ScrollView(this);
        sv.setClipToPadding(false);
        sv.setPadding(0, 0, 0, dp(112));
        LinearLayout p = page();
        String[] letters = {"A", "B", "C", "D"};
        for (int i = 0; i < qs.size(); i++) {
            final int qi = i; Q q = qs.get(i);
            LinearLayout qc = col();
            qc.setBackground(round(card(), 20));
            qc.setPadding(dp(16), dp(14), dp(16), dp(14));
            LinearLayout.LayoutParams qp = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            qp.setMargins(0, dp(12), 0, 0); qc.setLayoutParams(qp);
            qc.addView(tv((i + 1) + ". " + q.q, 16, text(), true));
            final List<TextView> opts = new ArrayList<>();
            for (int k = 0; k < q.options.length; k++) {
                final int oi = k;
                TextView o = tv(letters[k] + ".  " + q.options[k], 15, text(), false);
                o.setBackground(round(card2(), 14));
                o.setPadding(dp(14), dp(12), dp(14), dp(12));
                LinearLayout.LayoutParams op = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                op.setMargins(0, dp(8), 0, 0); o.setLayoutParams(op);
                o.setOnClickListener(v -> {
                    if (chosen[qi] != -1 || submitted) return; // first tap stays
                    chosen[qi] = oi;
                    for (int j = 0; j < opts.size(); j++) {
                        if (j == oi) {
                            opts.get(j).setBackground(round(accent(), 14));
                            opts.get(j).setTextColor(onAccent());
                            opts.get(j).setTypeface(fSemi);
                        } else opts.get(j).setAlpha(0.45f);
                    }
                    updateAnswered();
                });
                opts.add(o); qc.addView(o);
            }
            p.addView(qc);
        }
        Button bottom = btn("Submit", Color.parseColor("#00A651"), Color.WHITE);
        LinearLayout.LayoutParams bp = lp(ViewGroup.LayoutParams.MATCH_PARENT, dp(54));
        bp.setMargins(0, dp(20), 0, dp(10)); bottom.setLayoutParams(bp);
        bottom.setOnClickListener(v -> confirmSubmit());
        p.addView(bottom);
        sv.addView(p);
        root.addView(sv, lp(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        ((LinearLayout.LayoutParams) sv.getLayoutParams()).weight = 1;

        content.removeAllViews();
        content.addView(root, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        startTicker();
    }

    void updateAnswered() {
        int n = 0; for (int c : chosen) if (c != -1) n++;
        if (answeredTv != null) answeredTv.setText(n + "/" + examQs.size() + " answered");
    }

    void startTicker() {
        stopTicker();
        ticker = new Runnable() {
            @Override public void run() {
                long left = deadline - System.currentTimeMillis();
                if (left <= 0) { if (timerTv != null) timerTv.setText("00:00"); submitExam(true); return; }
                if (timerTv != null) {
                    timerTv.setText(fmtTime((int) Math.ceil(left / 1000.0)));
                    if (left < 60_000) timerTv.setTextColor(Color.parseColor("#E53935"));
                }
                handler.postDelayed(this, 250);
            }
        };
        handler.post(ticker);
    }
    void stopTicker() { if (ticker != null) handler.removeCallbacks(ticker); }

    void confirmSubmit() {
        if (submitted) return;
        int blank = 0; for (int c : chosen) if (c == -1) blank++;
        if (blank == 0) { submitExam(false); return; }
        new AlertDialog.Builder(this)
            .setTitle("Submit now?")
            .setMessage(blank + " blank = 0 marks. Submit now?")
            .setPositiveButton("Submit", (d, w) -> submitExam(false))
            .setNegativeButton("Keep answering", null)
            .show();
    }

    // ---------- result ----------
    void submitExam(boolean timeUp) {
        if (submitted) return;
        submitted = true; stopTicker();
        int correct = 0, wrong = 0, skip = 0;
        Map<String, int[]> topicStats = new LinkedHashMap<>(); // chapter -> [correct, attempted]
        Set<String> wrongSet = wrongIds();
        for (int i = 0; i < examQs.size(); i++) {
            Q q = examQs.get(i);
            int[] st = topicStats.computeIfAbsent(q.chapter, k -> new int[2]);
            if (chosen[i] == -1) skip++;
            else if (chosen[i] == q.answer) { correct++; st[0]++; st[1]++; wrongSet.remove(String.valueOf(q.id)); }
            else { wrong++; st[1]++; wrongSet.add(String.valueOf(q.id)); }
        }
        double score = correct - 0.5 * wrong;
        long usedSec = Math.min((System.currentTimeMillis() - examStart) / 1000, examQs.size() * 36L);
        saveWrong(wrongSet);
        sp.edit().putInt("answered", sp.getInt("answered", 0) + correct + wrong)
            .putInt("correct", sp.getInt("correct", 0) + correct).apply();
        markToday();
        saveHistory(examTitle, score, correct, wrong, skip, examQs.size(), usedSec);

        LinearLayout p = page();
        p.addView(header(timeUp ? "Time up" : "Result", fmtScore(score) + " / " + examQs.size()));
        p.addView(tv(examTitle + "\n✓ Correct " + correct + "   ✗ Wrong " + wrong + "   ○ Skipped " + skip
            + "\nTime used " + fmtTime((int) usedSec) + " · Accuracy "
            + (correct + wrong == 0 ? "—" : Math.round(100f * correct / (correct + wrong)) + "%"), 15, sub(), false));

        // analysis
        TextView ah = tv("Analysis", 20, text(), true); ah.setPadding(0, dp(18), 0, dp(4)); p.addView(ah);
        boolean any = false;
        for (Map.Entry<String, int[]> e : topicStats.entrySet()) {
            int c = e.getValue()[0], a = e.getValue()[1];
            if (a >= 2 && c * 100 / a < 60) {
                any = true;
                LinearLayout cardV = listCard(e.getKey() + " needs practice", c + "/" + a + " correct  ›");
                final String chapter = e.getKey();
                cardV.setOnClickListener(v -> {
                    List<Q> pool = new ArrayList<>();
                    for (Q q : all) if (q.chapter.equals(chapter)) pool.add(q);
                    showSetup(chapter, pool);
                });
                p.addView(cardV);
            }
        }
        if (!any) p.addView(tv("No weak topic in this set. Good work — try a bigger set or a year-wise full set.", 14, sub(), false));
        if (skip > 0) p.addView(tv("\nYou skipped " + skip + " — skipping saves marks when you have no idea.", 14, sub(), false));

        TextView rh = tv("Answers", 20, text(), true); rh.setPadding(0, dp(18), 0, dp(4)); p.addView(rh);
        String[] letters = {"A", "B", "C", "D"};
        for (int i = 0; i < examQs.size(); i++) {
            Q q = examQs.get(i);
            LinearLayout qc = col();
            qc.setBackground(round(card(), 20));
            qc.setPadding(dp(16), dp(14), dp(16), dp(14));
            LinearLayout.LayoutParams qp = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            qp.setMargins(0, dp(10), 0, 0); qc.setLayoutParams(qp);
            String mark = chosen[i] == -1 ? "○ Skipped" : chosen[i] == q.answer ? "✓ Correct" : "✗ Wrong";
            int markColor = chosen[i] == q.answer ? Color.parseColor("#00A651")
                : chosen[i] == -1 ? sub() : Color.parseColor("#E53935");
            qc.addView(tv(mark + " · " + q.exam + " · " + q.chapter, 12, markColor, true));
            qc.addView(tv((i + 1) + ". " + q.q, 15, text(), true));
            if (chosen[i] != -1 && chosen[i] != q.answer)
                qc.addView(tv("Your answer: " + letters[chosen[i]] + ". " + q.options[chosen[i]], 14, Color.parseColor("#E53935"), false));
            qc.addView(tv("Answer: " + letters[q.answer] + ". " + q.options[q.answer], 14, Color.parseColor("#00A651"), true));
            if (!q.hint.isEmpty()) qc.addView(tv(q.hint, 13, sub(), false));
            p.addView(qc);
        }
        Button home = btn("Done for today", accent(), onAccent());
        LinearLayout.LayoutParams hp = lp(ViewGroup.LayoutParams.MATCH_PARENT, dp(54));
        hp.setMargins(0, dp(20), 0, 0); home.setLayoutParams(hp);
        home.setOnClickListener(v -> selectNav(0, true));
        p.addView(home);
        setScreen(p);
    }

    // ---------- wrong / history ----------
    Set<String> wrongIds() {
        return new HashSet<>(sp.getStringSet("wrong", new HashSet<>()));
    }
    void saveWrong(Set<String> s) { sp.edit().putStringSet("wrong", s).apply(); }

    void showWrong() {
        LinearLayout p = page();
        p.addView(header("Wrong Notebook", "Fix old mistakes"));
        Set<String> ids = wrongIds();
        List<Q> pool = new ArrayList<>();
        for (Q q : all) if (ids.contains(String.valueOf(q.id))) pool.add(q);
        if (pool.isEmpty()) {
            p.addView(tv("No wrong questions yet. Give an exam — wrong answers will wait for you here.", 15, sub(), false));
        } else {
            p.addView(tv(pool.size() + " questions to fix. Answer correctly and they leave this list.", 15, sub(), false));
            Button start = btn("Practice " + Math.min(15, pool.size()) + " questions", accent(), onAccent());
            LinearLayout.LayoutParams sp2 = lp(ViewGroup.LayoutParams.MATCH_PARENT, dp(54));
            sp2.setMargins(0, dp(16), 0, 0); start.setLayoutParams(sp2);
            start.setOnClickListener(v -> startExam("Wrong Notebook", pick(pool, Math.min(15, pool.size()))));
            p.addView(start);
            for (Q q : pool) p.addView(listCard(q.q, q.exam + " · " + q.chapter));
        }
        setScreen(p);
    }

    void saveHistory(String title, double score, int c, int w, int s, int total, long usedSec) {
        try {
            JSONArray h = new JSONArray(sp.getString("history", "[]"));
            JSONObject j = new JSONObject();
            j.put("title", title); j.put("score", score); j.put("c", c); j.put("w", w);
            j.put("s", s); j.put("total", total); j.put("used", usedSec);
            j.put("date", new SimpleDateFormat("dd MMM, h:mm a", Locale.ENGLISH).format(new Date()));
            JSONArray nh = new JSONArray(); nh.put(j);
            for (int i = 0; i < Math.min(h.length(), 99); i++) nh.put(h.get(i));
            sp.edit().putString("history", nh.toString()).apply();
        } catch (Exception ignored) {}
    }

    void showHistory() {
        LinearLayout p = page();
        p.addView(header("Results", "History"));
        try {
            JSONArray h = new JSONArray(sp.getString("history", "[]"));
            if (h.length() == 0) p.addView(tv("No exams yet. Your results will be kept here.", 15, sub(), false));
            for (int i = 0; i < h.length(); i++) {
                JSONObject j = h.getJSONObject(i);
                p.addView(listCard(fmtScore(j.getDouble("score")) + " / " + j.getInt("total") + "  ·  " + j.getString("title"),
                    j.getString("date") + " · ✓" + j.getInt("c") + " ✗" + j.getInt("w") + " ○" + j.getInt("s")
                        + " · " + fmtTime(j.getInt("used"))));
            }
        } catch (Exception ignored) {}
        setScreen(p);
    }

    void showSearch() {
        LinearLayout p = page();
        p.addView(header("Search questions", "Search"));
        EditText et = new EditText(this);
        et.setHint("Type a word…");
        et.setTextColor(text()); et.setHintTextColor(sub());
        et.setTypeface(fMed); et.setTextSize(16);
        et.setBackground(roundS(card(), 99, border()));
        et.setPadding(dp(20), dp(14), dp(20), dp(14));
        p.addView(et);
        LinearLayout results = col(); p.addView(results);
        et.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence c, int a, int b, int d) {}
            public void onTextChanged(CharSequence c, int a, int b, int d) {
                results.removeAllViews();
                String q = c.toString().trim().toLowerCase();
                if (q.length() < 2) return;
                int shown = 0;
                for (Q item : all) {
                    if (shown >= 50) break;
                    if (item.q.toLowerCase().contains(q) || item.chapter.toLowerCase().contains(q)) {
                        shown++;
                        results.addView(listCard(item.q,
                            item.exam + " · " + item.chapter + "\nAnswer: " + item.options[item.answer]));
                    }
                }
                if (shown == 0) results.addView(tvW("\nNo question found.", 15, sub(), 0));
            }
            public void afterTextChanged(Editable e) {}
        });
        setScreen(p);
    }

    // ---------- helpers ----------
    String fmtTime(int sec) { return String.format(Locale.ENGLISH, "%02d:%02d", sec / 60, sec % 60); }
    String fmtScore(double s) { return s == Math.floor(s) ? String.valueOf((int) s) : String.valueOf(s); }

    void markToday() {
        Set<String> days = new HashSet<>(sp.getStringSet("days", new HashSet<>()));
        days.add(new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH).format(new Date()));
        sp.edit().putStringSet("days", days).apply();
    }
    int streak() {
        Set<String> days = sp.getStringSet("days", new HashSet<>());
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH);
        Calendar cal = Calendar.getInstance();
        if (!days.contains(f.format(cal.getTime()))) cal.add(Calendar.DAY_OF_YEAR, -1);
        int n = 0;
        while (days.contains(f.format(cal.getTime()))) { n++; cal.add(Calendar.DAY_OF_YEAR, -1); }
        return n;
    }

    @Override protected void onDestroy() { stopTicker(); super.onDestroy(); }

    // line icons drawn to match Space (book/calendar/shuffle/notebook/history/search/flame/target/trophy)
    class IconView extends View {
        final String type; int color;
        IconView(android.content.Context ctx, String type, int color) {
            super(ctx); this.type = type; this.color = color;
        }
        void setColor(int c) { color = c; invalidate(); }
        @Override protected void onDraw(Canvas cv) {
            float u = getWidth() / 24f;
            Paint pt = new Paint(Paint.ANTI_ALIAS_FLAG);
            pt.setColor(color); pt.setStyle(Paint.Style.STROKE);
            pt.setStrokeWidth(1.9f * u); pt.setStrokeCap(Paint.Cap.ROUND); pt.setStrokeJoin(Paint.Join.ROUND);
            Path pa = new Path();
            switch (type) {
                case "book":
                    pa.moveTo(12*u,6*u); pa.cubicTo(9*u,4*u,5*u,4*u,3*u,5*u); pa.lineTo(3*u,19*u);
                    pa.cubicTo(5*u,18*u,9*u,18*u,12*u,20*u); pa.cubicTo(15*u,18*u,19*u,18*u,21*u,19*u);
                    pa.lineTo(21*u,5*u); pa.cubicTo(19*u,4*u,15*u,4*u,12*u,6*u); pa.lineTo(12*u,20*u); break;
                case "calendar":
                    cv.drawRoundRect(new RectF(3*u,5*u,21*u,20*u),2*u,2*u,pt);
                    pa.moveTo(3*u,10*u); pa.lineTo(21*u,10*u);
                    pa.moveTo(8*u,3*u); pa.lineTo(8*u,7*u); pa.moveTo(16*u,3*u); pa.lineTo(16*u,7*u); break;
                case "shuffle":
                    pa.moveTo(3*u,7*u); pa.cubicTo(9*u,7*u,13*u,17*u,19*u,17*u);
                    pa.moveTo(15*u,13*u); pa.lineTo(19*u,17*u); pa.lineTo(15*u,21*u);
                    pa.moveTo(3*u,17*u); pa.cubicTo(7*u,17*u,9*u,14*u,11*u,12*u);
                    pa.moveTo(15*u,7*u); pa.lineTo(19*u,7*u); pa.moveTo(15*u,3*u); pa.lineTo(19*u,7*u); pa.lineTo(15*u,11*u); break;
                case "notebook":
                    cv.drawRoundRect(new RectF(5*u,3*u,17*u,21*u),2*u,2*u,pt);
                    pa.moveTo(9*u,3*u); pa.lineTo(9*u,21*u);
                    pa.moveTo(13*u,16*u); pa.lineTo(20*u,9*u); pa.lineTo(22*u,11*u); pa.lineTo(15*u,18*u); pa.lineTo(12*u,19*u); pa.close(); break;
                case "history":
                    pa.addArc(new RectF(4*u,4*u,20*u,20*u), -60, 300);
                    pa.moveTo(4*u,4*u); pa.lineTo(4*u,9*u); pa.lineTo(9*u,9*u);
                    pa.moveTo(12*u,8*u); pa.lineTo(12*u,12*u); pa.lineTo(15*u,14*u); break;
                case "search":
                    cv.drawCircle(11*u,11*u,7*u,pt);
                    pa.moveTo(16.5f*u,16.5f*u); pa.lineTo(21*u,21*u); break;
                case "flame":
                    pa.moveTo(12*u,3*u); pa.cubicTo(14*u,7*u,18*u,9*u,18*u,14*u);
                    pa.cubicTo(18*u,18*u,15*u,21*u,12*u,21*u); pa.cubicTo(9*u,21*u,6*u,18*u,6*u,14*u);
                    pa.cubicTo(6*u,11*u,8*u,9*u,9*u,7*u); pa.cubicTo(10*u,9*u,11*u,10*u,12*u,10*u);
                    pa.cubicTo(12*u,8*u,12*u,5*u,12*u,3*u); break;
                case "target":
                    cv.drawCircle(12*u,12*u,9*u,pt); cv.drawCircle(12*u,12*u,5*u,pt);
                    pt.setStyle(Paint.Style.FILL); cv.drawCircle(12*u,12*u,1.6f*u,pt); break;
                case "trophy":
                    pa.moveTo(7*u,4*u); pa.lineTo(17*u,4*u); pa.lineTo(17*u,10*u);
                    pa.cubicTo(17*u,14*u,14*u,16*u,12*u,16*u); pa.cubicTo(10*u,16*u,7*u,14*u,7*u,10*u); pa.close();
                    pa.moveTo(7*u,6*u); pa.cubicTo(4*u,6*u,4*u,11*u,7*u,11*u);
                    pa.moveTo(17*u,6*u); pa.cubicTo(20*u,6*u,20*u,11*u,17*u,11*u);
                    pa.moveTo(12*u,16*u); pa.lineTo(12*u,20*u); pa.moveTo(8*u,21*u); pa.lineTo(16*u,21*u); break;
            }
            cv.drawPath(pa, pt);
        }
    }
}
