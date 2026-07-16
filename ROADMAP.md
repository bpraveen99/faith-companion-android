# Faith Companion App - Future Roadmap

## 🌟 The "Discover" Tab (Replaces Library)
The goal of this tab is to transform static content into a dynamic, highly engaging daily destination for users.

### Planned Features
- [ ] **Playlists & Favorites**: Allow users to curate their own lists of favorite songs for quick access during worship.
- [ ] **Light Mode / Theming System**: Implement a toggleable Light Mode UI alongside the existing Dark Mode, enabling flexible dynamic styling tailored to user preferences.
- [ ] **Crossword Game**: A biblical/hymn-themed interactive crossword puzzle to increase user retention and casual engagement.
- [ ] **Christian Comics**: A visually engaging section for youth and casual readers.
- [ ] **Books Library**: A collection of offline-ready Christian literature and public domain books.
- [ ] **Verse of the Day**: A beautifully styled daily scripture card. (Implementation: All 365 calendar verses stored in a single Firebase document, fetched and cached locally to minimize reads while allowing instant cloud updates).

### Potential Feature Ideas
- [ ] **Interactive Prayer Wall**: A community board where users can share prayer requests and click "Praying" to encourage others.
- [ ] **Hymn of the Week Spotlight**: Feature a song on the Discover page along with the history/backstory of how the author wrote it.
- [ ] **Sermon Notes Journal**: A built-in rich text notepad for taking notes during Sunday service, saved directly to the device.
- [ ] **Daily Reading Plan**: A simple tracker to help users read the Bible in a year, tied into the existing Streak system.

## 🛠 Technical Debt & Maintenance
- [x] Optimize "Streams in the Desert" cloud syncing to use 1-read document structure.
- [ ] Migrate completely away from any experimental web-scraping to ensure long-term stability.
