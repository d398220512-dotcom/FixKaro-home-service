// Forward-only booking voice-note support. Existing booking_media records and photo uploads are preserved.
migrate((app) => {
  const media = app.findCollectionByNameOrId("booking_media");
  if (!media || media.type !== "base") {
    throw new Error('FixKaro media migration requires the existing booking_media collection.');
  }
  try {
    media.fields.getByName("voiceNote");
  } catch (_) {
    media.fields.add(new FileField({
      name: "voiceNote",
      required: false,
      maxSelect: 1,
      maxSize: 20971520,
      mimeTypes: [
        "audio/mpeg",
        "audio/mp4",
        "audio/aac",
        "audio/wav",
        "audio/x-wav",
        "audio/webm",
        "audio/ogg"
      ]
    }));
    app.save(media);
  }
}, (app) => {
  // Non-destructive rollback: retain uploaded customer evidence.
});
