import { Music, Mic2, Star, BookOpen, Globe, TreePine } from 'lucide-react';

export const CATEGORIES = [
    {
        id: 'hymns',
        name: 'Hymns',
        icon: BookOpen,
        color: 'from-blue-500 to-indigo-600',
        description: 'Classic Hymns of Faith'
    },
    {
        id: 'choruses',
        name: 'Choruses',
        icon: Music,
        color: 'from-purple-500 to-pink-600',
        description: 'Short Praise Songs'
    },
    {
        id: 'supplement',
        name: 'Supplement',
        icon: Star,
        color: 'from-orange-400 to-red-500',
        description: 'Additional Songs'
    },
    {
        id: 'Aradhana Geethalu',
        name: 'ఆరాధన గీతాలు',
        icon: Mic2,
        color: 'from-teal-400 to-emerald-600',
        description: 'Telugu Worship Songs'
    },
    {
        id: 'christmasCarols',
        name: 'Christmas Carols',
        icon: TreePine,
        color: 'from-red-500 to-emerald-600',
        description: 'Christmas Carols & Hymns'
    },
    // Example for future addition:
    // { 
    //   id: 'hindi', 
    //   name: 'Hindi Songs', 
    //   icon: Globe, 
    //   color: 'from-rose-500 to-red-600' 
    // }
];
