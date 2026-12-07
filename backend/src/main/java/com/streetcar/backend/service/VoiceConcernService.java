package com.streetcar.backend.service;

import com.streetcar.backend.model.Concern;
import com.streetcar.backend.model.ConcernDraft;
import com.streetcar.backend.model.VoiceConcerns;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Talk it through (SCRUM-201): a student's recording is transcribed, summed up by Claude as concerns in their
 * own voice, tidied to the app's copy rules and handed back as a proposal. Nothing is saved here, and neither
 * the audio nor the transcript is logged or stored; the student edits the proposal and saves it through
 * {@link ConcernService}.
 */
@Service
public class VoiceConcernService {
    /** About five minutes of a phone's recording, and well over five minutes of the website's 16 kHz WAV. */
    public static final long MAX_AUDIO_BYTES = 10L * 1024 * 1024;

    private static final Pattern NUMBER_RANGE = Pattern.compile("(\\d)\\s*[\\u2013\\u2014]\\s*(\\d)");
    private static final Pattern LONG_DASH = Pattern.compile("\\s*[\\u2012\\u2013\\u2014\\u2015\\u2E3A\\u2E3B]+\\s*");
    private static final Pattern BANG = Pattern.compile("([?.]?)!+");
    private static final Pattern SPACES = Pattern.compile("\\s+");
    private static final Pattern REPEATED_COMMA = Pattern.compile(",\\s*([,.?:;])");

    private final Transcriber transcriber;
    private final ConcernSummarizer summarizer;
    private final FfmpegAudioConverter converter;

    public VoiceConcernService(Transcriber transcriber, ConcernSummarizer summarizer, FfmpegAudioConverter converter) {
        this.transcriber = transcriber;
        this.summarizer = summarizer;
        this.converter = converter;
    }

    /** Whether a recording can be turned into concerns here: a transcription service and Claude are both set up. */
    public boolean available() {
        return transcriber.configured() && summarizer.configured();
    }

    /**
     * The transcript of the recording and the concerns proposed from it, neither saved.
     *
     * @throws VoiceException 503 not set up, 400 empty or unreadable, 413 too large, 415 a format that cannot be
     *                        taken or converted, 422 nothing said, 502 a provider failed
     */
    public VoiceConcerns propose(byte[] audio) {
        if (!available()) {
            throw VoiceException.notSetUp();
        }
        if (audio != null && audio.length > MAX_AUDIO_BYTES) {
            throw VoiceException.tooLarge();
        }
        AudioClip clip = AudioClip.of(audio);
        if (!transcriber.accepts(clip)) {
            clip = converter.toPcm16kMonoWav(clip);
        }
        String transcript = transcriber.transcribe(clip);
        if (transcript == null || transcript.isBlank()) {
            throw VoiceException.nothingSaid();
        }
        List<Concern> concerns = tidy(summarizer.summarize(transcript.strip()));
        if (concerns.isEmpty()) {
            throw VoiceException.nothingSaid();
        }
        return new VoiceConcerns(transcript.strip(), concerns);
    }

    /** Claude's concerns held to the copy rules and the length limits, blanks and repeats dropped, six at most. */
    static List<Concern> tidy(List<ConcernDraft> drafts) {
        List<Concern> tidied = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (ConcernDraft draft : drafts == null ? List.<ConcernDraft>of() : drafts) {
            if (draft == null || tidied.size() == ConcernService.MAX_CONCERNS) {
                continue;
            }
            String title = clip(stripFinalPeriod(plain(draft.title())), ConcernService.MAX_TITLE);
            String detail = clip(plain(draft.detail()), ConcernService.MAX_DETAIL);
            if (title.isEmpty() || detail.isEmpty() || !seen.add(title.toLowerCase(Locale.ROOT))) {
                continue;
            }
            tidied.add(ConcernService.concern(tidied.size(), title, detail));
        }
        return List.copyOf(tidied);
    }

    /** The app's copy rules: no emoji, no exclamation points, no em or en dashes (a comma takes their place). */
    static String plain(String text) {
        if (text == null) {
            return "";
        }
        StringBuilder kept = new StringBuilder(text.length());
        text.codePoints().filter(cp -> !isEmoji(cp)).forEach(kept::appendCodePoint);
        String clean = NUMBER_RANGE.matcher(kept).replaceAll("$1 to $2");
        clean = LONG_DASH.matcher(clean).replaceAll(", ");
        clean = BANG.matcher(clean).replaceAll(match -> match.group(1).equals("?") ? "?" : ".");
        clean = REPEATED_COMMA.matcher(clean).replaceAll("$1");
        clean = SPACES.matcher(clean).replaceAll(" ").strip();
        while (clean.startsWith(",")) {
            clean = clean.substring(1).strip();
        }
        while (clean.endsWith(",")) {
            clean = clean.substring(0, clean.length() - 1).strip();
        }
        return clean;
    }

    private static boolean isEmoji(int cp) {
        return cp == 0x200D || cp == 0x20E3 || (cp >= 0xFE00 && cp <= 0xFE0F)
                || (cp >= 0x1F000 && cp <= 0x1FAFF)
                || (cp >= 0x2600 && cp <= 0x27BF)
                || (cp >= 0x2B00 && cp <= 0x2BFF)
                || (cp >= 0xE0020 && cp <= 0xE007F);
    }

    private static String stripFinalPeriod(String title) {
        String trimmed = title;
        while (trimmed.endsWith(".")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1).strip();
        }
        return trimmed;
    }

    /** At most {@code max} characters, cut at a word boundary where there is one. */
    static String clip(String text, int max) {
        if (text.length() <= max) {
            return text;
        }
        String cut = text.substring(0, max);
        int space = cut.lastIndexOf(' ');
        if (space > max / 2) {
            cut = cut.substring(0, space);
        }
        return cut.replaceAll("[\\s,;:]+$", "");
    }
}
