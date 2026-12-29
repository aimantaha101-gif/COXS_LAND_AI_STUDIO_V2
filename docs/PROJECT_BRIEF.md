COX'S LAND

Complete AI Game Development Roadmap & Production Guideline

প্রজেক্টের ধরন: 3D Open-World Survival Game
প্রধান লক্ষ্য: Android Mobile
প্রযুক্তি: React + TypeScript + Three.js + Vite
প্রধান AI: Claude, Google AI Studio এবং ChatGPT

---

১. গেমের মূল পরিকল্পনা

COX'S LAND হবে বাংলাদেশের কক্সবাজারের প্রকৃতি থেকে অনুপ্রাণিত একটি Tropical Island Survival Game।

গেমের মধ্যে থাকবে:

- বিশাল সমুদ্র ও দ্বীপ।
- বালুকাময় সমুদ্রসৈকত।
- পাহাড়, বন ও জঙ্গল।
- বিভিন্ন ধরনের বন্য প্রাণী।
- মাছ ধরা ও শিকার।
- কাঠ, পাথর ও অন্যান্য সম্পদ সংগ্রহ।
- ঘরবাড়ি ও Base Building।
- Crafting এবং Cooking।
- Hunger, Thirst, Health ও Stamina।
- দিন-রাত পরিবর্তন।
- বৃষ্টি, ঝড় ও আবহাওয়া।
- Survival Exploration।
- ভবিষ্যতে Multiplayer।

২. কাজ করার নিয়ম

আমরা তিনটি AI-কে তিনটি দায়িত্ব দেব।

Claude: জটিল কোড, গেম সিস্টেম, ডিজাইন এবং ফাইল তৈরি করবে।

ChatGPT: পরিকল্পনা, নির্দেশনা, কোড যাচাই এবং প্যাকেজগুলোর সামঞ্জস্য পরীক্ষা করবে।

Google AI Studio: প্রস্তুত করা প্রজেক্ট একত্র করবে, UI ও 3D গেমের বাকি অংশ তৈরি করবে এবং পরীক্ষায় সাহায্য করবে।

গেমের সব কোড একই প্রযুক্তি ও একই Project Architecture অনুসরণ করবে।

---

৩. সম্পূর্ণ কাজের ১২টি প্যাকেজ

PACKAGE 01 — Game Architecture & Foundation

প্রথম এবং সবচেয়ে গুরুত্বপূর্ণ প্যাকেজ।

Claude যা তৈরি করবে:

- সম্পূর্ণ Game Architecture।
- Project Folder Structure।
- React + TypeScript Setup।
- Three.js Setup।
- Game Initialization System।
- Scene Management।
- Camera Management।
- Player এবং World-এর মধ্যে যোগাযোগের ব্যবস্থা।
- Shared Data Structures।
- Asset Loading System।
- Game Configuration।
- Error Handling।
- Performance Monitoring-এর প্রাথমিক ব্যবস্থা।

ডেলিভারি:

- সম্পূর্ণ Source Code।
- Project Structure।
- Architecture Documentation।
- Dependency Map।
- Integration Guide।
- ZIP Archive।

নিয়ম: এই প্যাকেজ চূড়ান্তভাবে ঠিক না হওয়া পর্যন্ত অন্য প্যাকেজ শুরু করা যাবে না।

---

PACKAGE 02 — Player & Mobile Control System

Claude তৈরি করবে:

- 3D Player Controller।
- Mobile Analog Joystick।
- Camera Follow System।
- Player Movement।
- Walking ও Running।
- Jumping।
- Sprinting।
- Swimming-এর প্রাথমিক ব্যবস্থা।
- Collision Detection।
- Gravity ও Physics।
- Touch Button System।
- Mobile Camera Rotation।

বিশেষ শর্ত:

Joystick যেন মসৃণভাবে কাজ করে। Player যেন মোবাইল স্ক্রিনের কন্ট্রোল দিয়ে স্বাভাবিকভাবে চলাফেরা করতে পারে।

ডেলিভারি: সম্পূর্ণ Player System এবং Joystick Module।

---

PACKAGE 03 — Island & Environment Design

এটি হবে গেমের সবচেয়ে বড় Visual Design Package।

তৈরি করতে হবে:

- Tropical Island Terrain।
- বিশাল Ocean।
- Beach এবং Shoreline।
- Mountain।
- Hills।
- Forest।
- Jungle।
- বিভিন্ন ধরনের গাছ।
- পাথর ও ঘাস।
- ছোট নদী ও জলাশয়।
- Natural Environment।
- Low-poly Environment Assets।

বিশেষ শর্ত:

দ্বীপ যেন দেখতে সুন্দর, প্রাকৃতিক ও বাস্তবসম্মত হয়। অতিরিক্ত কার্টুনের মতো যেন না দেখায়।

পরিবেশ Low-poly হবে, কিন্তু দেখতে সস্তা বা সাধারণ হবে না।

---

PACKAGE 04 — Character & Animation System

তৈরি করতে হবে:

- Main Player Character।
- Character Model।
- Character Rig।
- Idle Animation।
- Walking Animation।
- Running Animation।
- Jump Animation।
- Swimming Animation।
- Climbing-এর প্রাথমিক Animation।
- Landing Animation।
- Interaction Animation।
- Animation State Machine।

Player-এর Movement ও Animation যেন পরস্পরের সঙ্গে সামঞ্জস্যপূর্ণ হয়।

---

PACKAGE 05 — Survival Status System

গেমের Survival Mechanics তৈরি করবে।

যেমন:

- Health System।
- Hunger System।
- Thirst System।
- Stamina System।
- Energy System।
- Damage System।
- Healing System।
- Food Consumption।
- Water Consumption।
- Starvation।
- Dehydration।
- Player Death।
- Respawn System।

সব Status যেন Game UI-তে সঠিকভাবে দেখা যায়।

---

PACKAGE 06 — Inventory & Resource Collection

তৈরি করতে হবে:

- Inventory System।
- Item Management।
- Item Pickup।
- Item Drop।
- Item Stack।
- Resource Collection।
- Wood Collection।
- Stone Collection।
- Plant Collection।
- Food Collection।
- Item Information।
- Equipment Slots।
- Storage System-এর প্রাথমিক ব্যবস্থা।

Inventory যেন মোবাইলে সহজে ব্যবহার করা যায়।

---

PACKAGE 07 — Crafting, Cooking & Fishing

তৈরি করতে হবে:

Crafting:

- Crafting Menu।
- Crafting Recipes।
- Basic Tools।
- Weapons।
- Equipment।
- Building Materials।

Cooking:

- Campfire।
- Cooking System।
- Raw Food।
- Cooked Food।
- Food Quality।

Fishing:

- Fishing Rod।
- Fishing Mechanics।
- Fish Collection।
- Different Fish Types।

প্রতিটি কাজ Inventory ও Resource System-এর সঙ্গে সংযুক্ত থাকবে।

---

PACKAGE 08 — Wildlife & Animal AI

দ্বীপে বিভিন্ন ধরনের প্রাণী থাকবে।

তৈরি করতে হবে:

- Deer।
- Wild Boar।
- Birds।
- Fish।
- Small Animals।
- Dangerous Wildlife।
- Animal Movement।
- Animal Detection।
- Animal Behavior।
- Animal Escape।
- Animal Attack।
- Hunting System।
- Animal Health।
- Animal Drops।

প্রাণীদের আচরণ যেন একই রকম না হয়। প্রত্যেক প্রাণীর আলাদা আচরণ থাকবে।

---

PACKAGE 09 — Building & Shelter System

তৈরি করতে হবে:

- Basic Shelter।
- Wooden House।
- Small Hut।
- Walls।
- Roof।
- Floor।
- Doors।
- Windows।
- Storage Box।
- Campfire Placement।
- Building Preview।
- Building Placement।
- Construction System।
- Building Durability।

Player যেন নিজের পছন্দ অনুযায়ী ঘর তৈরি করতে পারে।

---

PACKAGE 10 — Weather & World Simulation

তৈরি করতে হবে:

- Day and Night Cycle।
- Sunrise।
- Sunset।
- Night Lighting।
- Rain System।
- Storm System।
- Wind।
- Cloud Movement।
- Fog।
- Environmental Sound।
- Ocean Wave Effects।
- Weather Changes।

দিন ও রাতের পরিবর্তন যেন গেমের পরিবেশে বাস্তবসম্মত প্রভাব ফেলে।

---

PACKAGE 11 — Game UI, Save & Settings

তৈরি করতে হবে:

- Main Menu।
- Start Game।
- Pause Menu।
- Settings।
- Graphics Settings।
- Audio Settings।
- Inventory UI।
- Crafting UI।
- Health Bar।
- Hunger Bar।
- Thirst Bar।
- Stamina Bar।
- Map UI।
- Interaction Buttons।
- Save Game।
- Load Game।
- Game Progress System।

UI যেন ছোট Android স্ক্রিনেও সুন্দরভাবে দেখা যায়।

---

PACKAGE 12 — Optimization, Integration & Final Testing

এটি সবশেষের প্যাকেজ।

কাজগুলো হবে:

- সব প্যাকেজ একত্র করা।
- Duplicate Code সরানো।
- Missing Dependency ঠিক করা।
- Broken References ঠিক করা।
- Player এবং Camera Testing।
- Joystick Testing।
- Collision Testing।
- Inventory Testing।
- Crafting Testing।
- Environment Testing।
- UI Testing।
- Memory Optimization।
- Low-end Android Optimization।
- 30 FPS Target Testing।
- Bug Fixing।
- Final Build Preparation।

Multiplayer: এই প্যাকেজে Multiplayer-এর ভবিষ্যৎ Architecture ও প্রস্তুতি থাকবে। পূর্ণাঙ্গ Multiplayer পরে আলাদা পর্যায়ে তৈরি হবে।

---

৪. Claude-এর সঙ্গে কাজ করার নিয়ম

প্রতিটি Package-এর জন্য আলাদা কাজের নির্দেশনা দেওয়া হবে।

একটি প্যাকেজ শেষ হওয়ার পর Claude-কে বলতে হবে:

1. সব ফাইল সম্পূর্ণ তৈরি করতে।
2. প্রতিটি ফাইলের কাজ ব্যাখ্যা করতে।
3. অন্য প্যাকেজের সঙ্গে সংযোগের নিয়ম দিতে।
4. প্রয়োজনীয় Dependencies উল্লেখ করতে।
5. Test Results দিতে।
6. Known Issues জানাতে।
7. README তৈরি করতে।
8. ZIP Archive তৈরি করতে।

প্রতিটি ZIP-এর নাম হবে:

- COXS_LAND_01_Architecture.zip
- COXS_LAND_02_Player_Control.zip
- COXS_LAND_03_Environment.zip
- COXS_LAND_04_Character_Animation.zip
- COXS_LAND_05_Survival_System.zip
- COXS_LAND_06_Inventory.zip
- COXS_LAND_07_Crafting.zip
- COXS_LAND_08_Wildlife.zip
- COXS_LAND_09_Building.zip
- COXS_LAND_10_Weather.zip
- COXS_LAND_11_UI_Save.zip
- COXS_LAND_12_Final_Integration.zip

প্রতিটি ZIP-এর সঙ্গে একটি ছোট Documentation File থাকবে।

---

৫. Claude-এর ক্রেডিট বাঁচানোর কৌশল

এটি খুব গুরুত্বপূর্ণ।

১. একই নির্দেশনা বারবার দেওয়া যাবে না।

২. একবারে একটি Package তৈরি করতে হবে।

৩. Claude-কে অপ্রয়োজনীয় ব্যাখ্যা না দিয়ে সরাসরি কাজের নির্দেশনা দিতে হবে।

৪. একটি Package-এর সব ফাইল একসঙ্গে তৈরি করতে হবে।

৫. কাজ শেষ হলে ZIP ও Documentation তৈরি করতে হবে।

৬. অল্প পরিবর্তনের জন্য সম্পূর্ণ Package আবার তৈরি করানো যাবে না।

৭. প্রতিটি Package-এর Source Code সংরক্ষণ করতে হবে।

৮. পরবর্তী Package তৈরি করার সময় পুরো পুরোনো কোড আবার লিখতে না দিয়ে শুধু প্রয়োজনীয় Interface ও Documentation ব্যবহার করতে হবে।

৯. একই Project Architecture বারবার পরিবর্তন করা যাবে না।

১০. বড় Asset তৈরি করার আগে তার প্রয়োজন, আকার ও Performance Budget নির্ধারণ করতে হবে।

গুরুত্বপূর্ণ: ZIP-এর আকার ছোট রাখার জন্য অপ্রয়োজনীয় Asset বাদ দেওয়া যাবে, কিন্তু প্রয়োজনীয় Source Code বাদ দেওয়া যাবে না।

---

৬. Google AI Studio-তে সবকিছু একত্র করার পদ্ধতি

Claude-এর সব কাজ শেষ হলে:

STEP 1: সব ZIP নিজের ডিভাইসে সংরক্ষণ করতে হবে।

STEP 2: সব প্যাকেজের ফাইল একটি Master Project Folder-এ সাজাতে হবে।

STEP 3: GitHub Repository তৈরি করতে হবে।

STEP 4: সব Source Code ও Assets GitHub-এ আপলোড করতে হবে।

STEP 5: Google AI Studio Build Mode-এ Repository Import করতে হবে, যদি বর্তমান Import সুবিধা দিয়ে প্রজেক্টটি সমর্থিত হয়।

STEP 6: Google AI Studio-কে সব Documentation ও Integration Instructions অনুসরণ করতে বলতে হবে।

STEP 7: সব Module একত্র করে Game Testing করতে হবে।

STEP 8: Final Build প্রস্তুত করতে হবে।

STEP 9: Android APK তৈরির জন্য প্রয়োজনীয় Packaging ও Testing করতে হবে।

মনে রাখতে হবে, Google AI Studio-তে একাধিক ZIP সরাসরি দিলেই সেগুলো স্বয়ংক্রিয়ভাবে একটি সম্পূর্ণ গেম হয়ে যাবে না। Integration ও Testing অপরিহার্য।

---

৭. গেমের Performance Target

বিষয়| লক্ষ্য
Platform| Android
RAM| 3–5.5 GB ডিভাইসকে লক্ষ্য
FPS| 30 FPS
Graphics| Optimized 3D
Environment| Low-poly, সুন্দর Visual
Camera| Third-person
Controls| Mobile Touch
Rendering| Three.js
Initial Multiplayer| নেই
Future Multiplayer| সমর্থনযোগ্য Architecture

প্রথম সংস্করণে বিশাল দ্বীপের সব অংশ একসঙ্গে লোড করা হবে না। প্রয়োজন অনুযায়ী পরিবেশের অংশ লোড ও আনলোড করার ব্যবস্থা থাকবে।

---

৮. আমাদের কাজের সঠিক ক্রম

পর্যায়| কাজ
Phase 1| Package 01
Phase 2| Package 02
Phase 3| Package 03
Phase 4| Package 04
Phase 5| Package 05–06
Phase 6| Package 07–08
Phase 7| Package 09–10
Phase 8| Package 11
Phase 9| Package 12
Final| Google AI Studio Integration

প্রতিটি Phase-এর পর ChatGPT দিয়ে কাজ যাচাই করা হবে।

---

৯. সবচেয়ে গুরুত্বপূর্ণ চূড়ান্ত নিয়ম

COX'S LAND শুধু দেখতে সুন্দর হলেই চলবে না। গেমটি খেলাও যেতে হবে।

তাই আমাদের অগ্রাধিকার:

1. Playable Gameplay।
2. Smooth Mobile Controls।
3. Stable Performance।
4. Functional Survival Systems।
5. Beautiful Environment।
6. Complete UI।
7. Future Multiplayer Support।

প্রথমে একটি ছোট কিন্তু সম্পূর্ণ খেলাযোগ্য Survival Experience তৈরি করতে হবে। এরপর ধীরে ধীরে দ্বীপ, প্রাণী, সম্পদ ও অন্যান্য ফিচার বাড়ানো হবে।

FINAL GOAL:

একটি সুন্দর, বাস্তবসম্মত, অপ্টিমাইজড, 3D Open-World Survival Game — COX'S LAND, যা Android মোবাইলে খেলা যাবে এবং ভবিষ্যতে Multiplayer-এ উন্নীত করা যাবে।