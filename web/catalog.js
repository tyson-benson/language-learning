// Each course owns its content, cast and entry point. Keep these IDs stable.
const catalog = [
  {
    id: 'ja-aobane',
    language: 'ja',
    locale: 'ja-JP',
    title: 'Aobane',
    languageName: 'Japanese',
    root: 'courses/ja/aobane/',
    legacyKey: 'aobane.story.v1',
    guestStore: 'aobane-v1',
    styles: ['style.css', 'arrivals.css', 'badge-desk.css', 'podcast.css', 'word-guide.css', 'foundations.css', 'ways.css'],
    // The production CLI loads the same course data without a browser or generated times.
    content: [
      'curriculum.js', 'session-index.js', 'scenes.js', 'modules.js', 'special.js',
      'love-data.js', 'love-scenes.js', 'course-map.js', 'openers.js', 'recordings.js', 'legacy-slots.js',
      'kana.js', 'foundation-basics.js', 'foundation-everyday.js', 'foundation-grammar.js',
      'foundation-conversation.js', 'foundation-links.js', 'conversation-links.js',
      'ways-core.js', 'ways-advanced.js', 'ways-fandom.js', 'ways-snow.js', 'ways-love.js',
      'ways-more.js', 'ways-scenes.js', 'station-words.js', 'pilot-words.js', 'pilot-times.js',
      'core-replies.js', 'fandom-replies.js', 'snow-replies.js', 'love-replies.js', 'dialogue-words.js',
      'core-turns.js', 'fandom-turns.js', 'snow-turns.js', 'snow-advanced-turns.js', 'love-turns.js', 'advanced-turns.js',
      'word-data.js', 'audio-lessons.js', 'reader.js'
    ],
    get scripts() {
      return [...this.content, 'packages.js', 'love.js', 'foundations.js', 'ways.js', 'shelf.js',
        'audio.js', 'arrivals.js', 'session-service.js', 'badge-desk.js', 'word-guide.js', 'podcast.js', 'study-times.js', 'studio-pages.js', 'app.js']
    }
  }
]
