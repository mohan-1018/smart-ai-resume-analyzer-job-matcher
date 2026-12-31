package com.smartresume.service;

import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Tracks REAL platform statistics from actual usage:
 * - resumesAnalyzed: incremented every time a resume is analyzed via the backend
 * - dailyAnalysis: per-day counts for the admin usage-trend chart (real data)
 */
@Service
public class StatsService {

    private final AtomicLong resumesAnalyzed = new AtomicLong(0);
    private final List<String> analysisDates = new CopyOnWriteArrayList<>();
    private final Map<String, Long> dailyAnalysis = new LinkedHashMap<>();

    /**
     * Called whenever a resume is analyzed through the backend.
     */
    public void incrementResumesAnalyzed() {
        long count = resumesAnalyzed.incrementAndGet();
        String today = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE);
        Long currentCount = dailyAnalysis.get(today);
        dailyAnalysis.put(today, currentCount == null
            ? 1L
            : Long.valueOf(currentCount.longValue() + 1L));
        if (count % 100 == 0) {
            System.out.println("StatsService: " + count + " resumes analyzed so far");
        }
    }

    public long getResumesAnalyzed() {
        return resumesAnalyzed.get();
    }

    /**
     * Returns real daily analysis counts for the last N days (oldest -> newest).
     * Days with no activity are included as 0 so the chart stays continuous.
     */
    public Map<String, Long> getDailyAnalysis(int days) {
        LocalDate today = LocalDate.now();
        Map<String, Long> result = new LinkedHashMap<>();

        for (int i = days - 1; i >= 0; i--) {
            LocalDate date = today.minusDays(i);
            String key = date.format(DateTimeFormatter.ISO_LOCAL_DATE);
            result.put(key, dailyAnalysis.getOrDefault(key, 0L));
        }
        return result;
    }

    public List<String> getAnalysisDates() {
        return List.copyOf(analysisDates);
    }
}

