export const getSearchHistory = () => {
    try {
        const saved = localStorage.getItem('searchHistory');
        return saved ? JSON.parse(saved) : [];
    } catch (e) {
        return [];
    }
};

export const addToSearchHistory = (item) => {
    let history = getSearchHistory();

    if (typeof item === 'string') {
        // Remove exact string duplicates (case-insensitive)
        history = history.filter(h => typeof h !== 'string' || h.toLowerCase() !== item.toLowerCase());
        history.unshift(item);
    } else {
        // It's a song object: Remove duplicates by ID AND by Title (string)
        history = history.filter(h => {
            if (typeof h === 'string') return h.toLowerCase() !== item.title.toLowerCase();
            return h.id !== item.id;
        });
        history.unshift(item);
    }

    // Limit to 10 items
    const newHistory = history.slice(0, 10);
    localStorage.setItem('searchHistory', JSON.stringify(newHistory));

    // Dispatch a custom event so Search component can update in real-time if open
    window.dispatchEvent(new Event('searchHistoryUpdated'));

    return newHistory;
};


export const removeFromSearchHistory = (itemToRemove) => {
    let history = getSearchHistory();

    if (typeof itemToRemove === 'string') {
        history = history.filter(h => typeof h !== 'string' || h !== itemToRemove);
    } else {
        history = history.filter(h => typeof h === 'string' || h.id !== itemToRemove.id);
    }

    localStorage.setItem('searchHistory', JSON.stringify(history));
    window.dispatchEvent(new Event('searchHistoryUpdated'));
    return history;
};

export const clearSearchHistory = () => {
    localStorage.removeItem('searchHistory');
    window.dispatchEvent(new Event('searchHistoryUpdated'));
    return [];
};

export const removeSongFromHistoryById = (songId) => {
    let history = getSearchHistory();
    const newHistory = history.filter(h => typeof h === 'string' || h.id !== songId);
    if (history.length !== newHistory.length) {
        localStorage.setItem('searchHistory', JSON.stringify(newHistory));
        window.dispatchEvent(new Event('searchHistoryUpdated'));
    }
};

export const removeBookFromHistoryById = (bookId) => {
    let history = getSearchHistory();
    const newHistory = history.filter(h => typeof h === 'string' || h.bookId !== bookId);
    if (history.length !== newHistory.length) {
        localStorage.setItem('searchHistory', JSON.stringify(newHistory));
        window.dispatchEvent(new Event('searchHistoryUpdated'));
    }
};
