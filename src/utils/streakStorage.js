const STREAK_KEY = 'church_songs_daily_streak';

export const MILESTONES = {
    7: {
        id: 'faithful-starter',
        name: 'Faithful Starter',
        icon: 'Star',
        color: 'text-yellow-400',
        bg: 'bg-yellow-400/20',
        border: 'border-yellow-400/50',
        animation: 'sparkles',
        verses: [
            "His master replied, 'Well done, good and faithful servant!...' (Matthew 25:21)",
            "Let us not become weary in doing good, for at the proper time we will reap a harvest if we do not give up. (Galatians 6:9)",
            "Commit your actions to the LORD, and your plans will succeed. (Proverbs 16:3)",
            "The LORD makes firm the steps of the one who delights in him. (Psalm 37:23)",
            "For I know the plans I have for you... plans to give you hope and a future. (Jeremiah 29:11)",
            "Trust in the LORD with all your heart and lean not on your own understanding. (Proverbs 3:5)",
            "In all your ways submit to him, and he will make your paths straight. (Proverbs 3:6)",
            "I have set the LORD always before me. Because he is at my right hand, I will not be shaken. (Psalm 16:8)",
            "But those who hope in the LORD will renew their strength. They will soar on wings like eagles. (Isaiah 40:31)",
            "And let us consider how we may spur one another on toward love and good deeds. (Hebrews 10:24)",
            "Being confident of this, that he who began a good work in you will carry it on to completion. (Philippians 1:6)",
            "Taste and see that the LORD is good; blessed is the one who takes refuge in him. (Psalm 34:8)",
            "Create in me a pure heart, O God, and renew a steadfast spirit within me. (Psalm 51:10)",
            "Whatever you do, work at it with all your heart, as working for the Lord. (Colossians 3:23)",
            "Let the morning bring me word of your unfailing love, for I have put my trust in you. (Psalm 143:8)"
        ]
    },
    30: {
        id: 'worship-warrior',
        name: 'Worship Warrior',
        icon: 'Shield',
        color: 'text-blue-400',
        bg: 'bg-blue-400/20',
        border: 'border-blue-400/50',
        animation: 'orbs',
        verses: [
            "But thanks be to God, who gives us the victory through our Lord Jesus Christ. (1 Corinthians 15:57)",
            "The LORD is my strength and my shield; my heart trusts in him, and he helps me. (Psalm 28:7)",
            "I can do all this through him who gives me strength. (Philippians 4:13)",
            "Finally, be strong in the Lord and in his mighty power. (Ephesians 6:10)",
            "Put on the full armor of God, so that you can take your stand against the devil’s schemes. (Ephesians 6:11)",
            "For the Spirit God gave us does not make us timid, but gives us power, love and self-discipline. (2 Timothy 1:7)",
            "No, in all these things we are more than conquerors through him who loved us. (Romans 8:37)",
            "The LORD will fight for you; you need only to be still. (Exodus 14:14)",
            "Have I not commanded you? Be strong and courageous. Do not be afraid; do not be discouraged. (Joshua 1:9)",
            "The name of the LORD is a fortified tower; the righteous run to it and are safe. (Proverbs 18:10)",
            "You are my hiding place; you will protect me from trouble and surround me with songs of deliverance. (Psalm 32:7)",
            "For the word of God is alive and active. Sharper than any double-edged sword. (Hebrews 4:12)",
            "Through you we push back our enemies; through your name we trample our foes. (Psalm 44:5)",
            "He trains my hands for battle; my arms can bend a bow of bronze. (Psalm 18:34)",
            "Greater is he that is in you, than he that is in the world. (1 John 4:4)"
        ]
    },
    100: {
        id: 'psalm-keeper',
        name: 'Psalm Keeper',
        icon: 'Mountain',
        color: 'text-emerald-400',
        bg: 'bg-emerald-400/20',
        border: 'border-emerald-400/50',
        animation: 'sunburst',
        verses: [
            "I have hidden your word in my heart that I might not sin against you. (Psalm 119:11)",
            "Your word is a lamp for my feet, a light on my path. (Psalm 119:105)",
            "Blessed is the one who does not walk in step with the wicked... but whose delight is in the law of the LORD. (Psalm 1:1-2)",
            "All Scripture is God-breathed and is useful for teaching, rebuking, correcting and training in righteousness. (2 Timothy 3:16)",
            "The grass withers and the flowers fall, but the word of our God endures forever. (Isaiah 40:8)",
            "Oh, how I love your law! I meditate on it all day long. (Psalm 119:97)",
            "As the deer pants for streams of water, so my soul pants for you, my God. (Psalm 42:1)",
            "Keep this Book of the Law always on your lips; meditate on it day and night. (Joshua 1:8)",
            "The unfolding of your words gives light; it gives understanding to the simple. (Psalm 119:130)",
            "Let the message of Christ dwell among you richly as you teach and admonish one another. (Colossians 3:16)",
            "How sweet are your words to my taste, sweeter than honey to my mouth! (Psalm 119:103)",
            "For whatever was written in earlier times was written for our instruction, so that through perseverance... we might have hope. (Romans 15:4)",
            "Blessed are those who hear the word of God and observe it. (Luke 11:28)",
            "My soul faints with longing for your salvation, but I have put my hope in your word. (Psalm 119:81)",
            "You are my refuge and my shield; I have put my hope in your word. (Psalm 119:114)"
        ]
    },
    365: {
        id: 'year-of-praise',
        name: 'Year of Praise',
        icon: 'Crown',
        color: 'text-amber-500',
        bg: 'bg-amber-500/20',
        border: 'border-amber-500/50',
        animation: 'confetti',
        verses: [
            "Let everything that has breath praise the LORD. Praise the LORD. (Psalm 150:6)",
            "Because of the LORD’s great love we are not consumed, for his compassions never fail. They are new every morning... (Lamentations 3:22-23)",
            "I have fought the good fight, I have finished the race, I have kept the faith. (2 Timothy 4:7)",
            "Therefore, I urge you, brothers and sisters, in view of God’s mercy, to offer your bodies as a living sacrifice. (Romans 12:1)",
            "I will bless the LORD at all times; his praise shall continually be in my mouth. (Psalm 34:1)",
            "Rejoice always, pray continually, give thanks in all circumstances. (1 Thessalonians 5:16-18)",
            "Through Jesus, therefore, let us continually offer to God a sacrifice of praise. (Hebrews 13:15)",
            "Sing to the LORD a new song; sing to the LORD, all the earth. (Psalm 96:1)",
            "Praise the LORD, my soul; all my inmost being, praise his holy name. (Psalm 103:1)",
            "From the rising of the sun to the place where it sets, the name of the LORD is to be praised. (Psalm 113:3)",
            "Great is the LORD and most worthy of praise; his greatness no one can fathom. (Psalm 145:3)",
            "You will be enriched in every way so that you can be generous on every occasion... (2 Corinthians 9:11)",
            "For from him and through him and for him are all things. To him be the glory forever! Amen. (Romans 11:36)",
            "And whatever you do, whether in word or deed, do it all in the name of the Lord Jesus... (Colossians 3:17)",
            "Worthy are you, our Lord and God, to receive glory and honor and power, for you created all things. (Revelation 4:11)"
        ]
    }
};

export const getCurrentBadge = () => {
    const data = getStreakData();
    const streak = data.currentStreak;
    if (streak >= 365) return MILESTONES[365];
    if (streak >= 100) return MILESTONES[100];
    if (streak >= 30) return MILESTONES[30];
    if (streak >= 7) return MILESTONES[7];
    return null;
};

export const clearJustEarnedBadge = () => {
    const data = getStreakData();
    if (data.justEarnedBadge) {
        delete data.justEarnedBadge;
        saveStreakData(data);
    }
};

// Helper to get local date string YYYY-MM-DD
const getLocalDateString = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

// Calculate difference in days between two date strings (YYYY-MM-DD)
const getDaysDifference = (dateStr1, dateStr2) => {
    const d1 = new Date(dateStr1);
    const d2 = new Date(dateStr2);
    // Use UTC to avoid daylight saving time issues
    const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    return Math.floor((utc2 - utc1) / (1000 * 60 * 60 * 24));
};

export const getStreakData = () => {
    const defaultData = {
        currentStreak: 0,
        bestStreak: 0,
        freezesAvailable: 0,
        lastCompletedDate: null,
        history: {}
    };

    try {
        const stored = localStorage.getItem(STREAK_KEY);
        let data = stored ? JSON.parse(stored) : defaultData;

        const todayStr = getLocalDateString();

        if (data.lastCompletedDate) {
            const diff = getDaysDifference(data.lastCompletedDate, todayStr);

            // If they missed more than 1 day
            if (diff > 1) {
                // If diff is 2 and they have a freeze, use the freeze
                if (diff === 2 && data.freezesAvailable > 0) {
                    data.freezesAvailable -= 1;
                    // Treat yesterday as "frozen" but don't increment streak for it
                    // They just don't lose the streak, lastCompletedDate remains the day before yesterday
                } else {
                    // Streak broken
                    data.currentStreak = 0;
                    data.freezesAvailable = 0;
                    data.earnedVerses = {};
                }

                // Save updated state
                saveStreakData(data);
            }
        }

        // Initialize today in history if not exists
        if (!data.history) data.history = {};
        if (!data.history[todayStr]) {
            data.history[todayStr] = { dailyBread: false, streams: false, completed: false };
            saveStreakData(data);
        }

        return data;
    } catch (e) {
        console.error("Failed to parse streak data", e);
        return defaultData;
    }
};

const saveStreakData = (data) => {
    localStorage.setItem(STREAK_KEY, JSON.stringify(data));
};

export const markDevotionalRead = (type) => { // 'dailyBread' | 'streams'
    const data = getStreakData();
    const todayStr = getLocalDateString();

    if (!data.history[todayStr]) {
        data.history[todayStr] = { dailyBread: false, streams: false, completed: false };
    }

    // If already completed today, no need to do anything
    if (data.history[todayStr].completed) return data;

    data.history[todayStr][type] = true;

    // Check if both are now true
    if (data.history[todayStr].dailyBread && data.history[todayStr].streams) {
        data.history[todayStr].completed = true;

        data.currentStreak += 1;
        data.lastCompletedDate = todayStr;

        if (data.currentStreak > data.bestStreak) {
            data.bestStreak = data.currentStreak;
        }

        // Earn a freeze every 7 days, cap at 3
        if (data.currentStreak > 0 && data.currentStreak % 7 === 0) {
            data.freezesAvailable = Math.min(3, data.freezesAvailable + 1);
        }

        // Check if they just hit a milestone
        if (MILESTONES[data.currentStreak]) {
            const milestone = MILESTONES[data.currentStreak];
            const randomVerse = milestone.verses[Math.floor(Math.random() * milestone.verses.length)];

            if (!data.earnedVerses) data.earnedVerses = {};
            data.earnedVerses[data.currentStreak] = randomVerse;

            data.justEarnedBadge = {
                ...milestone,
                verse: randomVerse
            };
        } else {
            delete data.justEarnedBadge;
        }

        // Dispatch event so App.jsx can reschedule notifications
        window.dispatchEvent(new Event('app:streak_updated'));
    }

    saveStreakData(data);
    return data;
};

// For the weekly view
export const getWeeklyHistory = () => {
    const data = getStreakData();
    const today = new Date();
    const currentDayOfWeek = today.getDay(); // 0 (Sun) to 6 (Sat)

    // Get last Sunday
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - currentDayOfWeek);

    const week = [];

    for (let i = 0; i < 7; i++) {
        const d = new Date(startDate);
        d.setDate(startDate.getDate() + i);
        const dateStr = getLocalDateString(d);

        let state = 'future'; // default

        const diff = getDaysDifference(dateStr, getLocalDateString(today));

        if (diff < 0) {
            state = 'future';
        } else if (diff === 0) {
            state = 'today';
            if (data.history[dateStr]?.completed) state = 'today-completed';
        } else {
            // Past days
            if (data.history[dateStr]?.completed) {
                state = 'completed';
            } else {
                state = 'missed';
            }
        }

        week.push({
            dayName: ['S', 'M', 'T', 'W', 'T', 'F', 'S'][i],
            date: d.getDate(),
            dateStr: dateStr,
            state: state
        });
    }

    return week;
};
