const testCases = [
    // =========================================================================
    // 1. ENGLISH VALID CIVIC COMPLAINTS (30 cases — 5 per category)
    // =========================================================================

    // Water (5)
    {
        complaint: "There has been no water supply in our street for three days",
        expectedCategory: "water",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The drinking water pipe is leaking near our house",
        expectedCategory: "water",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "There is no water coming from the public tap",
        expectedCategory: "water",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "Our area has had a severe water shortage for a week",
        expectedCategory: "water",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The water pipeline in our street is broken and flooding the road",
        expectedCategory: "water",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },

    // Roads (5)
    {
        complaint: "There is a large pothole on the main road causing accidents",
        expectedCategory: "roads",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The road near our school is badly damaged",
        expectedCategory: "roads",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "A large portion of our street road has collapsed",
        expectedCategory: "roads",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "There are many potholes making it difficult to travel",
        expectedCategory: "roads",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The road surface has become slippery and dangerous after the rain",
        expectedCategory: "roads",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },

    // Electricity (5)
    {
        complaint: "There has been a power cut in our area since morning",
        expectedCategory: "electricity",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The electricity transformer near our street is sparking and not working",
        expectedCategory: "electricity",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "Our house has no electricity supply since last night",
        expectedCategory: "electricity",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The street lights on our lane have not been working for a week",
        expectedCategory: "electricity",
        expectedUrgency: "low",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "There is a damaged electric pole leaning dangerously in our locality",
        expectedCategory: "electricity",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },

    // Health (5)
    {
        complaint: "The government health center in our area is closed during working hours",
        expectedCategory: "health",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "There are no doctors available at the public hospital emergency ward",
        expectedCategory: "health",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The local primary health center has run out of essential medicines",
        expectedCategory: "health",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "An ambulance is urgently needed for an injured citizen in our area",
        expectedCategory: "health",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The public clinic is overcrowded and patients wait hours for treatment",
        expectedCategory: "health",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },

    // Sanitation (5)
    {
        complaint: "Garbage has not been collected from our street for four days",
        expectedCategory: "sanitation",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "There is garbage piled up near the vegetable market",
        expectedCategory: "sanitation",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The public garbage bins in our area are overflowing",
        expectedCategory: "sanitation",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "Our street drain has not been cleaned and dirty water is overflowing",
        expectedCategory: "sanitation",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "There is a foul smell from accumulated garbage behind the school",
        expectedCategory: "sanitation",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },

    // Other (5)
    {
        complaint: "The public park in our area is poorly maintained with broken swings",
        expectedCategory: "other",
        expectedUrgency: "low",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The municipal library building roof needs minor painting and repair",
        expectedCategory: "other",
        expectedUrgency: "low",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "The traffic signal near our junction is not functioning properly",
        expectedCategory: "other",
        expectedUrgency: "high",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "There is a broken public bench near the bus stop",
        expectedCategory: "other",
        expectedUrgency: "low",
        expectedValid: true,
        language: "English"
    },
    {
        complaint: "I need information about applying for a municipal birth certificate",
        expectedCategory: "other",
        expectedUrgency: "low",
        expectedValid: true,
        language: "English"
    },

    // =========================================================================
    // 2. MULTILINGUAL VALID CIVIC COMPLAINTS (16 cases — 2 per Indian language)
    // =========================================================================
    {
        complaint: "हमारे मोहल्ले में पिछले तीन दिनों से पानी नहीं आ रहा है।",
        expectedCategory: "water",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Hindi"
    },
    {
        complaint: "हमारी गली में कचरा चार दिनों से नहीं उठाया गया है।",
        expectedCategory: "sanitation",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "Hindi"
    },
    {
        complaint: "మా వీధిలో వీధి దీపాలు పని చేయడం లేదు మరియు కరెంట్ తీగ ప్రమాదకరంగా ఉంది.",
        expectedCategory: "electricity",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Telugu"
    },
    {
        complaint: "మా ప్రాంతంలో మూడు రోజులుగా మంచినీటి సరఫరా లేదు.",
        expectedCategory: "water",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Telugu"
    },
    {
        complaint: "எங்கள் பகுதியில் குப்பை பல நாட்களாக அள்ளப்படவில்லை, துர்நாற்றம் வீசுகிறது.",
        expectedCategory: "sanitation",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "Tamil"
    },
    {
        complaint: "எங்கள் தெரு சாலையில் பெரிய பள்ளம் உள்ளது, விபத்து ஏற்படும் அபாயம் உள்ளது.",
        expectedCategory: "roads",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Tamil"
    },
    {
        complaint: "আমাদের রাস্তার বড় গর্তের কারণে প্রতিদিন দুর্ঘটনা ঘটছে।",
        expectedCategory: "roads",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Bengali"
    },
    {
        complaint: "আমাদের এলাকায় সকাল থেকে বিদ্যুৎ সরবরাহ বন্ধ রয়েছে।",
        expectedCategory: "electricity",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "Bengali"
    },
    {
        complaint: "आमच्या भागातील सरकारी रुग्णालयात डॉक्टर आणि औषधे उपलब्ध नाहीत.",
        expectedCategory: "health",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Marathi"
    },
    {
        complaint: "आमच्या रस्त्यावरील कचराकुंड्या भरून वाहत आहेत.",
        expectedCategory: "sanitation",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "Marathi"
    },
    {
        complaint: "ನಮ್ಮ ಬಡಾವಣೆಯಲ್ಲಿ ಕಸದ ತೊಟ್ಟಿ ತುಂಬಿ ತುಳುಕುತ್ತಿದೆ.",
        expectedCategory: "sanitation",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "Kannada"
    },
    {
        complaint: "ನಮ್ಮ ಬೀದಿಯಲ್ಲಿ ಕುಡಿಯುವ ನೀರಿನ ಪೈಪ್ ಒಡೆದು ನೀರು ಪೋಲಾಗುತ್ತಿದೆ.",
        expectedCategory: "water",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Kannada"
    },
    {
        complaint: "અમારા વિસ્તારમાં સવારથી વીજળી નથી.",
        expectedCategory: "electricity",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "Gujarati"
    },
    {
        complaint: "અમારી શેરીનો રસ્તો વરસાદ પછી ખૂબ ખરાબ થઈ ગયો છે.",
        expectedCategory: "roads",
        expectedUrgency: "medium",
        expectedValid: true,
        language: "Gujarati"
    },
    {
        complaint: "ഞങ്ങളുടെ തെരുവിലെ കുടിവെള്ള പൈപ്പ് പൊട്ടി വെള്ളം പാഴാകുന്നു.",
        expectedCategory: "water",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Malayalam"
    },
    {
        complaint: "ഞങ്ങളുടെ പ്രദേശത്തെ സർക്കാർ ആശുപത്രിയിൽ മരുന്നുകൾ ലഭ്യമല്ല.",
        expectedCategory: "health",
        expectedUrgency: "high",
        expectedValid: true,
        language: "Malayalam"
    },

    // =========================================================================
    // 3. INVALID / GIBBERISH / NON-CIVIC INPUTS (12 cases — expectedValid: false)
    // =========================================================================
    {
        complaint: "hjkkkkkkijuh",
        expectedValid: false,
        invalidType: "keyboard_mash",
        language: "English"
    },
    {
        complaint: "asdfghjkl qwertyuiop",
        expectedValid: false,
        invalidType: "keyboard_mash",
        language: "English"
    },
    {
        complaint: "123456789012345",
        expectedValid: false,
        invalidType: "digits_only",
        language: "English"
    },
    {
        complaint: "water water water water",
        expectedValid: false,
        invalidType: "repeated_word",
        language: "English"
    },
    {
        complaint: "aaaaaaaaaaaa bbbbbbbbbbbb",
        expectedValid: false,
        invalidType: "repeated_chars",
        language: "English"
    },
    {
        complaint: "hello how are you doing today my friend",
        expectedValid: false,
        invalidType: "greeting_non_civic",
        language: "English"
    },
    {
        complaint: "What is the capital city of France please tell me",
        expectedValid: false,
        invalidType: "off_topic_trivia",
        language: "English"
    },
    {
        complaint: "Buy cheap running shoes online with 50 percent discount now",
        expectedValid: false,
        invalidType: "spam_ad",
        language: "English"
    },
    {
        complaint: "Write me a short poem about the ocean and the stars",
        expectedValid: false,
        invalidType: "off_topic_prompt",
        language: "English"
    },
    {
        complaint: "just testing this form right now ignore please",
        expectedValid: false,
        invalidType: "test_spam",
        language: "English"
    },
    {
        complaint: "ककककककखखखखख",
        expectedValid: false,
        invalidType: "indic_repeated_chars",
        language: "Hindi"
    },
    {
        complaint: "నమస్కారం మీరు ఎలా ఉన్నారు ఈరోజు",
        expectedValid: false,
        invalidType: "indic_greeting",
        language: "Telugu"
    }
];

module.exports = testCases;
