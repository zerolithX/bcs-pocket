package com.bcspocket;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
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

    // ---------- ui roots ----------
    FrameLayout content;
    LinearLayout navBar;
    View navPill;
    final List<LinearLayout> navItems = new ArrayList<>();
    final List<TextView> navIcons = new ArrayList<>(), navLabels = new ArrayList<>();
    int navIndex = 0;
    final String[] NAV = {"Subjects", "Years", "Mixed", "Wrong", "History"};
    final String[] NAV_ICON = {"▦", "▤", "⇄", "✎", "◷"};

    // ---------- exam state ----------
    List<Q> examQs; int[] chosen; long deadline, examStart; String examTitle;
    Handler handler = new Handler(); Runnable ticker; TextView timerTv, answeredTv;
    boolean submitted;

    // colors
    int bg() { return dark ? Color.parseColor("#161121") : Color.parseColor("#F7F7F4"); }
    int card() { return dark ? Color.parseColor("#241C36") : Color.WHITE; }
    int card2() { return dark ? Color.parseColor("#2E2447") : Color.parseColor("#EEEEF2"); }
    int text() { return dark ? Color.parseColor("#F3EFFC") : Color.parseColor("#1A1A22"); }
    int sub() { return dark ? Color.parseColor("#B9AED6") : Color.parseColor("#6B6B78"); }
    int accent() { return dark ? Color.parseColor("#C9B8FF") : Color.parseColor("#5B4BC4"); }
    int onAccent() { return dark ? Color.parseColor("#241A45") : Color.WHITE; }

    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    GradientDrawable round(int color, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color); g.setCornerRadius(dp(radius)); return g;
    }
    TextView tv(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(size); t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }
    LinearLayout col() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    LinearLayout row() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    LinearLayout.LayoutParams lpM(int w, int h, int m) { LinearLayout.LayoutParams p = lp(w, h); p.setMargins(m, m, m, m); return p; }

    Button btn(String s, int bgC, int fgC) {
        Button b = new Button(this);
        b.setText(s); b.setTextColor(fgC); b.setTextSize(15); b.setAllCaps(false);
        b.setTypeface(Typeface.DEFAULT_BOLD); b.setBackground(round(bgC, 99));
        b.setPadding(dp(18), dp(10), dp(18), dp(10)); return b;
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        sp = getSharedPreferences("bcs", MODE_PRIVATE);
        dark = sp.getBoolean("dark", true);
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
        LinearLayout root = col(); root.setBackgroundColor(bg());
        content = new FrameLayout(this);
        root.addView(content, lp(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        ((LinearLayout.LayoutParams) content.getLayoutParams()).weight = 1;

        FrameLayout navWrap = new FrameLayout(this);
        navWrap.setPadding(dp(14), dp(6), dp(14), dp(14));
        FrameLayout navBox = new FrameLayout(this);
        navBox.setBackground(round(dark ? Color.parseColor("#211A33") : Color.WHITE, 99));
        navPill = new View(this);
        navPill.setBackground(round(accent(), 99));
        navBox.addView(navPill, new FrameLayout.LayoutParams(dp(64), dp(52)));
        ((FrameLayout.LayoutParams) navPill.getLayoutParams()).setMargins(dp(5), dp(5), 0, dp(5));

        navBar = row();
        navItems.clear(); navIcons.clear(); navLabels.clear();
        for (int i = 0; i < NAV.length; i++) {
            final int idx = i;
            LinearLayout item = col(); item.setGravity(Gravity.CENTER);
            item.setPadding(0, dp(7), 0, dp(7));
            TextView icon = tv(NAV_ICON[i], 19, i == navIndex ? onAccent() : sub(), true);
            icon.setGravity(Gravity.CENTER);
            TextView label = tv(NAV[i], 11, i == navIndex ? onAccent() : sub(), true);
            label.setGravity(Gravity.CENTER);
            label.setAlpha(i == navIndex ? 1f : 0.55f);
            item.addView(icon); item.addView(label);
            item.setOnClickListener(v -> selectNav(idx, true));
            navBar.addView(item, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
            ((LinearLayout.LayoutParams) item.getLayoutParams()).weight = 1;
            navItems.add(item); navIcons.add(icon); navLabels.add(label);
        }
        navBox.addView(navBar, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        navWrap.addView(navBox);
        root.addView(navWrap);
        setContentView(root);
        navBox.post(() -> movePill(navIndex, false));
    }

    void movePill(int idx, boolean animate) {
        if (navItems.isEmpty() || navItems.get(0).getWidth() == 0) return;
        int w = navItems.get(0).getWidth();
        ViewGroup.LayoutParams p = navPill.getLayoutParams();
        p.width = w - dp(10); navPill.setLayoutParams(p);
        float target = idx * w;
        if (animate) navPill.animate().translationX(target).setDuration(420)
            .setInterpolator(new OvershootInterpolator(1.4f)).start();
        else navPill.setTranslationX(target);
    }

    void selectNav(int idx, boolean navigate) {
        navIndex = idx;
        movePill(idx, true);
        for (int i = 0; i < NAV.length; i++) {
            boolean sel = i == idx;
            navIcons.get(i).setTextColor(sel ? onAccent() : sub());
            navLabels.get(i).setTextColor(sel ? onAccent() : sub());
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
        else showHistory();
    }

    void setScreen(View v) {
        content.removeAllViews();
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(bg());
        sv.addView(v);
        content.addView(sv, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    LinearLayout page() {
        LinearLayout p = col(); p.setPadding(dp(20), dp(18), dp(20), dp(24));
        return p;
    }

    LinearLayout header(String small, String big) {
        LinearLayout h = col();
        LinearLayout top = row();
        TextView t = tv(small, 13, accent(), true);
        top.addView(t, lp(0, ViewGroup.LayoutParams.WRAP_CONTENT));
        ((LinearLayout.LayoutParams) t.getLayoutParams()).weight = 1;
        Button theme = btn(dark ? "☀ Light" : "☾ Dark", card2(), text());
        theme.setTextSize(13);
        theme.setOnClickListener(v -> {
            dark = !dark; sp.edit().putBoolean("dark", dark).apply();
            buildShell(); selectNav(navIndex, true);
        });
        top.addView(theme);
        h.addView(top);
        TextView b = tv(big, 32, text(), true);
        b.setPadding(0, dp(8), 0, dp(4));
        h.addView(b);
        return h;
    }

    // ---------- home / subjects ----------
    void showHome() {
        LinearLayout p = page();
        p.addView(header("✦ BCS Preliminary · 10th–50th", "Ready for\ntoday's quiz?"));
        p.addView(tv(all.size() + " previous-year questions. Pick 10–50, all on one timed page — answers + analysis after you submit.", 15, sub(), false));

        // stats
        LinearLayout stats = row(); stats.setPadding(0, dp(16), 0, dp(4));
        int wrongCount = wrongIds().size();
        int answered = sp.getInt("answered", 0), correct = sp.getInt("correct", 0);
        String acc = answered == 0 ? "—" : Math.round(100f * correct / answered) + "%";
        stats.addView(statCard("♨ " + streak(), "day streak", "#FBE3B9", "#6B4A00"));
        stats.addView(statCard("◎ " + acc, "accuracy · " + answered + " answered", "#CFF2D8", "#14532D"));
        LinearLayout wc = statCard("✎ " + wrongCount, "wrong notebook →", "#FFD9E2", "#7A1030");
        wc.setOnClickListener(v -> selectNav(3, true));
        stats.addView(wc);
        p.addView(stats);

        // mixed card
        LinearLayout mixed = col();
        mixed.setBackground(round(dark ? Color.parseColor("#3B2E6E") : Color.parseColor("#5B4BC4"), 28));
        mixed.setPadding(dp(20), dp(18), dp(20), dp(18));
        LinearLayout.LayoutParams mp = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        mp.setMargins(0, dp(12), 0, 0); mixed.setLayoutParams(mp);
        mixed.addView(tv("Mixed Quiz — 52nd Pattern", 21, Color.WHITE, true));
        mixed.addView(tv("বাংলা · English · বাংলাদেশ · আন্তর্জাতিক · গণিত", 14, Color.parseColor("#D9D2F5"), false));
        Button play = btn("▶  10–50 Q", Color.parseColor("#FFC24B"), Color.parseColor("#3A2A00"));
        LinearLayout.LayoutParams pp = lp(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pp.setMargins(0, dp(12), 0, 0); play.setLayoutParams(pp);
        play.setOnClickListener(v -> showSetup("Mixed Quiz — 52nd Pattern", mixedPool()));
        mixed.addView(play);
        p.addView(mixed);

        LinearLayout weekly = listCard("🏆  Weekly Model Test", "50 mixed questions · 30:00 · 52nd pattern");
        weekly.setOnClickListener(v -> startExam("Weekly Model Test", pick(mixedPool(), 50)));
        p.addView(weekly);

        TextView sh = tv("Subjects", 20, text(), true);
        sh.setPadding(0, dp(20), 0, dp(6)); p.addView(sh);
        for (Map.Entry<String, List<Q>> e : bySubject.entrySet()) {
            LinearLayout c = listCard(e.getKey(), e.getValue().size() + " questions  ›");
            c.setOnClickListener(v -> showTopics(e.getKey()));
            p.addView(c);
        }
        p.addView(tv("\nAnswers are third-party, not an official BPSC key.", 12, sub(), false));
        setScreen(p);
    }

    LinearLayout statCard(String big, String small, String bgHex, String fgHex) {
        LinearLayout c = col();
        c.setBackground(round(Color.parseColor(bgHex), 24));
        c.setPadding(dp(14), dp(14), dp(10), dp(14));
        LinearLayout.LayoutParams p = lp(0, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.weight = 1; p.setMargins(dp(4), 0, dp(4), 0); c.setLayoutParams(p);
        c.addView(tv(big, 19, Color.parseColor(fgHex), true));
        c.addView(tv(small, 12, Color.parseColor(fgHex), false));
        return c;
    }

    LinearLayout listCard(String title, String subtitle) {
        LinearLayout c = col();
        c.setBackground(round(card(), 24));
        c.setPadding(dp(18), dp(15), dp(18), dp(15));
        LinearLayout.LayoutParams p = lp(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.setMargins(0, dp(10), 0, 0); c.setLayoutParams(p);
        c.addView(tv(title, 16, text(), true));
        c.addView(tv(subtitle, 13, sub(), false));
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
                            opts.get(j).setTypeface(Typeface.DEFAULT_BOLD);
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
}
