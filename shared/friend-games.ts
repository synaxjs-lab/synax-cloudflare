// Shared, dependency-free rules. The Worker owns the canonical state.
import {EXTRA_VIBE_QUESTIONS} from './vibe-extra.ts';
export const ROUND_COUNT=10;
export const GOMOKU_SIZE=15;
export const QUESTIONS: {prompt:string;options:string[]}[] = [
 {
  "prompt": "Your ideal weekend?",
  "options": [
   "Stay home and relax",
   "Explore somewhere new",
   "Play games together",
   "Meet friends"
  ]
 },
 {
  "prompt": "Pick a snack for movie night.",
  "options": [
   "Popcorn",
   "Chips",
   "Chocolate",
   "Fruit"
  ]
 },
 {
  "prompt": "What kind of music do you reach for?",
  "options": [
   "Pop",
   "Rock",
   "Chill / lo-fi",
   "A bit of everything"
  ]
 },
 {
  "prompt": "Best way to spend a rainy day?",
  "options": [
   "Read",
   "Watch a movie",
   "Play games",
   "Listen to music"
  ]
 },
 {
  "prompt": "Choose a holiday destination.",
  "options": [
   "Mountains",
   "Beach",
   "Big city",
   "Countryside"
  ]
 },
 {
  "prompt": "When you get free time, what do you do first?",
  "options": [
   "Chat with friends",
   "Play a game",
   "Watch videos",
   "Work on a hobby"
  ]
 },
 {
  "prompt": "Which season is your favorite?",
  "options": [
   "Summer",
   "Rainy season",
   "Autumn",
   "Winter"
  ]
 },
 {
  "prompt": "Pick a movie genre.",
  "options": [
   "Comedy",
   "Adventure",
   "Mystery",
   "Animation"
  ]
 },
 {
  "prompt": "What makes a great gift?",
  "options": [
   "Something handmade",
   "A useful item",
   "A shared experience",
   "A surprise snack"
  ]
 },
 {
  "prompt": "Which pet would you choose?",
  "options": [
   "Cat",
   "Dog",
   "Bird",
   "No pet"
  ]
 },
 {
  "prompt": "What would you order for dinner?",
  "options": [
   "Pizza",
   "Noodles",
   "Rice and curry",
   "Sandwiches"
  ]
 },
 {
  "prompt": "Which superpower sounds most fun?",
  "options": [
   "Flying",
   "Teleportation",
   "Talking to animals",
   "Understanding every language"
  ]
 },
 {
  "prompt": "Which activity sounds best with a friend?",
  "options": [
   "Board games",
   "A walk",
   "Cooking together",
   "Movie marathon"
  ]
 },
 {
  "prompt": "Choose a place to hang out.",
  "options": [
   "Park",
   "Cafe",
   "Home",
   "Library"
  ]
 },
 {
  "prompt": "What's your preferred game style?",
  "options": [
   "Strategy",
   "Puzzle",
   "Adventure",
   "Party games"
  ]
 },
 {
  "prompt": "Pick a creative hobby.",
  "options": [
   "Drawing",
   "Music",
   "Photography",
   "Writing"
  ]
 },
 {
  "prompt": "Which school break activity sounds best?",
  "options": [
   "Sports",
   "Talking",
   "Reading",
   "Snacking"
  ]
 },
 {
  "prompt": "How do you usually plan an outing?",
  "options": [
   "Plan every detail",
   "Decide on the day",
   "Pick one main activity",
   "Let a friend suggest"
  ]
 },
 {
  "prompt": "What's your favorite weather?",
  "options": [
   "Sunny",
   "Cloudy",
   "Rainy",
   "Cool and breezy"
  ]
 },
 {
  "prompt": "Choose a drink.",
  "options": [
   "Water",
   "Juice",
   "Milkshake",
   "Tea"
  ]
 },
 {
  "prompt": "Which time of day do you enjoy most?",
  "options": [
   "Morning",
   "Afternoon",
   "Evening",
   "Night"
  ]
 },
 {
  "prompt": "Pick a dessert.",
  "options": [
   "Ice cream",
   "Cake",
   "Brownie",
   "Sweet fruit"
  ]
 },
 {
  "prompt": "What's your ideal game night?",
  "options": [
   "Chess or strategy",
   "Word games",
   "Co-op video games",
   "Silly quizzes"
  ]
 },
 {
  "prompt": "What would you rather learn?",
  "options": [
   "An instrument",
   "A language",
   "Programming",
   "Art"
  ]
 },
 {
  "prompt": "Which room decoration would you pick?",
  "options": [
   "Plants",
   "Fairy lights",
   "Posters",
   "Minimal design"
  ]
 },
 {
  "prompt": "Pick a fictional adventure.",
  "options": [
   "Space exploration",
   "Underwater discovery",
   "Enchanted forest",
   "Time travel"
  ]
 },
 {
  "prompt": "What do you appreciate in a friendly conversation?",
  "options": [
   "Jokes",
   "Interesting ideas",
   "Shared stories",
   "Quiet companionship"
  ]
 },
 {
  "prompt": "What is your preferred way to celebrate?",
  "options": [
   "Small gathering",
   "Outdoor activity",
   "Special meal",
   "Relaxed evening"
  ]
 },
 {
  "prompt": "Choose a breakfast.",
  "options": [
   "Toast",
   "Paratha",
   "Cereal",
   "Fruit and yogurt"
  ]
 },
 {
  "prompt": "Which kind of puzzle is most fun?",
  "options": [
   "Word puzzle",
   "Logic puzzle",
   "Jigsaw",
   "Number puzzle"
  ]
 },
 {
  "prompt": "Pick a color palette.",
  "options": [
   "Pastel",
   "Bright",
   "Dark",
   "Earth tones"
  ]
 },
 {
  "prompt": "Which would you rather collect?",
  "options": [
   "Books",
   "Stickers",
   "Game items",
   "Photos"
  ]
 },
 {
  "prompt": "Choose a school project format.",
  "options": [
   "Poster",
   "Presentation",
   "Model",
   "Video"
  ]
 },
 {
  "prompt": "What would you do on a long train ride?",
  "options": [
   "Look out the window",
   "Listen to music",
   "Read",
   "Play a game"
  ]
 },
 {
  "prompt": "Which picnic activity sounds best?",
  "options": [
   "Frisbee",
   "Card games",
   "Taking photos",
   "Talking"
  ]
 },
 {
  "prompt": "Pick a fictional companion.",
  "options": [
   "Robot",
   "Dragon",
   "Talking cat",
   "Friendly alien"
  ]
 }
];

export const VIBE_QUESTION_START=36;
QUESTIONS.push(...[
  {
    "prompt": "Which little gesture would make you smile the most?",
    "options": [
      "A good morning text",
      "A thoughtful compliment",
      "A song sent just for me",
      "A funny surprise message"
    ]
  },
  {
    "prompt": "What kind of compliment feels the sweetest?",
    "options": [
      "Your smile is lovely",
      "You always make me laugh",
      "I love talking to you",
      "You have such a kind heart"
    ]
  },
  {
    "prompt": "What would make you blush a little?",
    "options": [
      "A sincere compliment",
      "An adorable nickname",
      "A sweet unexpected message",
      "A cute handwritten note"
    ]
  },
  {
    "prompt": "Which message would you most like to wake up to?",
    "options": [
      "Good morning, sunshine",
      "Hope you have a lovely day",
      "I found a song you might like",
      "A cute meme with no context"
    ]
  },
  {
    "prompt": "What makes a conversation extra special?",
    "options": [
      "Cute teasing",
      "Late-night deep talks",
      "Random jokes",
      "Sweet little compliments"
    ]
  },
  {
    "prompt": "Which is the cutest way to say you miss someone?",
    "options": [
      "Wish you were here",
      "Sending a song",
      "An adorable GIF",
      "Just a simple I miss you"
    ]
  },
  {
    "prompt": "Which kind of nickname is cutest?",
    "options": [
      "Sunshine",
      "A silly inside joke",
      "A shortened name",
      "No nickname, just my name"
    ]
  },
  {
    "prompt": "What would be the sweetest surprise?",
    "options": [
      "A little handwritten card",
      "A playlist made for me",
      "My favorite snack",
      "Remembering something I mentioned"
    ]
  },
  {
    "prompt": "Which kind of crush story do you like most?",
    "options": [
      "Friends who slowly get closer",
      "A funny first meeting",
      "A shy secret crush",
      "A spontaneous connection"
    ]
  },
  {
    "prompt": "What catches your attention first?",
    "options": [
      "A warm smile",
      "A great sense of humor",
      "Kindness to others",
      "The way someone listens"
    ]
  },
  {
    "prompt": "How would you react to a cute compliment?",
    "options": [
      "Smile and say thanks",
      "Compliment them back",
      "Make a silly joke",
      "Get a little shy"
    ]
  },
  {
    "prompt": "Which moment sounds the cutest?",
    "options": [
      "Sharing an umbrella",
      "Watching the sunset",
      "Laughing until we cry",
      "Picking songs for each other"
    ]
  },
  {
    "prompt": "What makes you feel appreciated?",
    "options": [
      "Someone checking in",
      "Someone remembering details",
      "A heartfelt message",
      "Someone cheering me on"
    ]
  },
  {
    "prompt": "Which emoji best fits a sweet message?",
    "options": [
      "😊",
      "🫶",
      "✨",
      "🌷"
    ]
  },
  {
    "prompt": "What is your favorite kind of cute teasing?",
    "options": [
      "Playful nicknames",
      "Silly challenges",
      "Friendly jokes",
      "No teasing, just compliments"
    ]
  },
  {
    "prompt": "Which small gift sounds most thoughtful?",
    "options": [
      "A flower",
      "A little doodle",
      "A favorite chocolate",
      "A handwritten note"
    ]
  },
  {
    "prompt": "Pick a perfect conversation setting.",
    "options": [
      "Under a starry sky",
      "A cozy cafe",
      "A quiet walk",
      "A rainy afternoon chat"
    ]
  },
  {
    "prompt": "Which song would you share with someone special?",
    "options": [
      "A cheerful pop song",
      "A soft love song",
      "A nostalgic favorite",
      "A funny unexpected song"
    ]
  },
  {
    "prompt": "What kind of text makes you smile at your phone?",
    "options": [
      "A cute compliment",
      "A random funny thought",
      "A thoughtful check-in",
      "A shared inside joke"
    ]
  },
  {
    "prompt": "What is the best way to make someone feel better?",
    "options": [
      "Listen to them",
      "Send a silly meme",
      "Offer encouraging words",
      "Ask what they need"
    ]
  },
  {
    "prompt": "Which is the cutest photo idea?",
    "options": [
      "Matching silly poses",
      "A sunset picture",
      "A candid laugh",
      "A photo of something that reminds me of them"
    ]
  },
  {
    "prompt": "What would be the most adorable shared tradition?",
    "options": [
      "A song of the day",
      "A funny daily question",
      "A goodnight message",
      "A weekly photo challenge"
    ]
  },
  {
    "prompt": "Which quality makes someone extra charming?",
    "options": [
      "Being thoughtful",
      "Being funny",
      "Being confident but kind",
      "Being a great listener"
    ]
  },
  {
    "prompt": "How do you prefer to show you care?",
    "options": [
      "Little thoughtful messages",
      "Remembering important things",
      "Helping when asked",
      "Making them laugh"
    ]
  },
  {
    "prompt": "Which kind of movie scene makes you smile?",
    "options": [
      "A shy compliment",
      "A funny misunderstanding",
      "A thoughtful surprise",
      "A sweet reunion"
    ]
  },
  {
    "prompt": "What is the best kind of goodnight message?",
    "options": [
      "Sleep well",
      "Sweet dreams",
      "A funny final joke",
      "Hope tomorrow is wonderful"
    ]
  },
  {
    "prompt": "Which flower would you choose as a cute surprise?",
    "options": [
      "Rose",
      "Sunflower",
      "Tulip",
      "Daisy"
    ]
  },
  {
    "prompt": "What would make a shared playlist perfect?",
    "options": [
      "Soft romantic songs",
      "Cheerful favorites",
      "Nostalgic songs",
      "A mix of everything"
    ]
  },
  {
    "prompt": "What would you pick for a cute outing?",
    "options": [
      "Ice cream",
      "A bookstore",
      "A sunset walk",
      "A picnic"
    ]
  },
  {
    "prompt": "How would you start a playful conversation?",
    "options": [
      "Guess what happened today",
      "Tell me something cute",
      "A random would-you-rather",
      "A funny photo"
    ]
  },
  {
    "prompt": "Which compliment would you give someone first?",
    "options": [
      "You have great taste",
      "You are really thoughtful",
      "You are so funny",
      "You make conversations fun"
    ]
  },
  {
    "prompt": "What makes an inside joke special?",
    "options": [
      "The funny memory",
      "How random it is",
      "That only we understand it",
      "It always makes us laugh"
    ]
  },
  {
    "prompt": "What is your favorite little sign of caring?",
    "options": [
      "Asking how my day went",
      "Remembering my favorite song",
      "Sending encouragement",
      "Respecting my quiet time"
    ]
  },
  {
    "prompt": "Which kind of connection feels most natural?",
    "options": [
      "Lots of laughter",
      "Comfortable silence",
      "Honest conversations",
      "Creative little surprises"
    ]
  },
  {
    "prompt": "What would you choose as a cute shared memory?",
    "options": [
      "A funny picture",
      "A favorite song",
      "A memorable conversation",
      "A little souvenir"
    ]
  },
  {
    "prompt": "What is the sweetest way to end a conversation?",
    "options": [
      "Take care",
      "Talk soon",
      "A little heart emoji",
      "One last joke"
    ]
  }
]);
// Append-only IDs preserve all previously saved answers.
QUESTIONS.push(...[
  {
    "prompt": "Which rom-com first-kiss setting feels sweetest?",
    "options": [
      "Under fairy lights",
      "After a sunset walk",
      "In a quiet garden",
      "A spontaneous movie moment"
    ]
  },
  {
    "prompt": "What makes a first kiss feel right in a love story?",
    "options": [
      "Both feel ready",
      "A sweet buildup",
      "A quiet moment",
      "When they ask first"
    ]
  },
  {
    "prompt": "What would make a crush's text stand out?",
    "options": [
      "A specific compliment",
      "A hilarious comeback",
      "A thoughtful question",
      "An unexpected good-luck wish"
    ]
  },
  {
    "prompt": "Which type of flirting is actually charming?",
    "options": [
      "Witty banter",
      "Shy smiles",
      "Genuine compliments",
      "Playful wordplay"
    ]
  },
  {
    "prompt": "What is the best response to a terrible pickup line?",
    "options": [
      "An even worse one",
      "A laughing emoji",
      "Rate it 2 out of 10",
      "Pretend it worked"
    ]
  },
  {
    "prompt": "Which romantic movie trope wins?",
    "options": [
      "Slow burn",
      "Accidental meet-cute",
      "Opposites attract",
      "Friends to something more"
    ]
  },
  {
    "prompt": "What makes a date memorable?",
    "options": [
      "Feeling understood",
      "Laughing a lot",
      "A thoughtful plan",
      "A funny unexpected moment"
    ]
  },
  {
    "prompt": "Which compliment sounds the least cheesy?",
    "options": [
      "You make ordinary days fun",
      "You notice the little things",
      "Your laugh is contagious",
      "You have excellent timing"
    ]
  },
  {
    "prompt": "What would be the cutest way to ask someone out?",
    "options": [
      "A handwritten note",
      "A simple honest question",
      "A clever invitation",
      "A funny doodle"
    ]
  },
  {
    "prompt": "Which imaginary date sounds best?",
    "options": [
      "A bookstore cafe",
      "A fair with games",
      "A rooftop sunset",
      "A picnic in the park"
    ]
  },
  {
    "prompt": "If a crush sends a meme at midnight, what is the vibe?",
    "options": [
      "Elite humor",
      "They remembered me",
      "Go to sleep already",
      "Send a better meme"
    ]
  },
  {
    "prompt": "Which is the best kind of goodnight message?",
    "options": [
      "Sleep well",
      "Tomorrow will be better",
      "One last awful joke",
      "A tiny heart"
    ]
  },
  {
    "prompt": "What's more attractive than a perfect selfie?",
    "options": [
      "Being kind to strangers",
      "Keeping promises",
      "Being able to apologize",
      "Being curious"
    ]
  },
  {
    "prompt": "What makes a romantic gesture awkward in a good way?",
    "options": [
      "A nervous speech",
      "An accidentally funny card",
      "A tiny surprise",
      "An embarrassed grin"
    ]
  },
  {
    "prompt": "Which fictional duo would you root for?",
    "options": [
      "Two witty rivals",
      "Two shy friends",
      "Two chaotic detectives",
      "Two creative dreamers"
    ]
  },
  {
    "prompt": "Which is the best excuse for smiling at your phone?",
    "options": [
      "A clever joke",
      "A message from a crush",
      "An absurd sticker",
      "A compliment you didn't expect"
    ]
  },
  {
    "prompt": "Pick a date-night dessert.",
    "options": [
      "Chocolate brownie",
      "Ice cream sundae",
      "Strawberry cake",
      "Two cups of hot chocolate"
    ]
  },
  {
    "prompt": "What is your favorite kind of romantic story ending?",
    "options": [
      "A funny callback",
      "A hopeful new beginning",
      "A heartfelt confession",
      "A quiet happy moment"
    ]
  },
  {
    "prompt": "Which small detail is most worth remembering?",
    "options": [
      "Favorite snack",
      "Favorite song",
      "Birthday",
      "An important upcoming event"
    ]
  },
  {
    "prompt": "Which tiny act of kindness deserves a gold medal?",
    "options": [
      "Saving a seat",
      "Sharing notes",
      "Checking in before an exam",
      "Remembering a small promise"
    ]
  },
  {
    "prompt": "What is a green flag in a crush?",
    "options": [
      "Respecting boundaries",
      "Being honest",
      "Having their own interests",
      "Being kind when stressed"
    ]
  },
  {
    "prompt": "If someone needs space, what's the best reaction?",
    "options": [
      "Give them space",
      "Ask what would help",
      "Send a brief supportive message",
      "Agree on when to catch up"
    ]
  },
  {
    "prompt": "Which is the best way to handle a misunderstanding?",
    "options": [
      "Ask what they meant",
      "Explain calmly",
      "Apologize if needed",
      "Take a short break first"
    ]
  },
  {
    "prompt": "Pick a harmless couple nickname from a sitcom.",
    "options": [
      "The chaos duo",
      "The snack thieves",
      "The sleepyheads",
      "The dramatic duo"
    ]
  },
  {
    "prompt": "What would make a handwritten card perfect?",
    "options": [
      "A terrible pun",
      "A sincere note",
      "A cute drawing",
      "A shared memory"
    ]
  },
  {
    "prompt": "Which playful rivalry sounds funniest?",
    "options": [
      "Who makes better tea",
      "Who has worse jokes",
      "Who finds better memes",
      "Who can stay awake longer"
    ]
  },
  {
    "prompt": "What kind of surprise is genuinely fun?",
    "options": [
      "A new playlist",
      "A small handmade gift",
      "A funny postcard",
      "A surprise treat"
    ]
  },
  {
    "prompt": "Which text has the most main-character energy?",
    "options": [
      "Plot twist: I finished my homework",
      "Today's episode was chaotic",
      "Breaking news: I need snacks",
      "The universe owes me a nap"
    ]
  },
  {
    "prompt": "Pick a spooky but funny date theme.",
    "options": [
      "A ghost-themed cafe",
      "A mystery movie",
      "A silly costume contest",
      "A haunted-house board game"
    ]
  },
  {
    "prompt": "Which fake villain origin story is funniest?",
    "options": [
      "My toast landed butter-side down",
      "The Wi-Fi stopped working",
      "Someone ate the last samosa",
      "My alarm rang on a holiday"
    ]
  },
  {
    "prompt": "What would a ghost say on a first date?",
    "options": [
      "Sorry, I have no body",
      "I'm here for the boo-tiful view",
      "I have a haunting sense of humor",
      "Let's not ghost each other"
    ]
  },
  {
    "prompt": "What is the most dramatic minor inconvenience?",
    "options": [
      "One percent battery",
      "A missing pen",
      "A soggy biscuit",
      "An untied shoelace"
    ]
  },
  {
    "prompt": "Choose a ridiculous apocalypse survival snack.",
    "options": [
      "Biscuits",
      "Instant noodles",
      "Chocolate",
      "Chips"
    ]
  },
  {
    "prompt": "What's the best sarcastic response to a bad joke?",
    "options": [
      "I'm calling the pun police",
      "A masterpiece of terrible comedy",
      "Please return my last ten seconds",
      "That deserves a slow clap"
    ]
  },
  {
    "prompt": "Which imaginary curse is funniest?",
    "options": [
      "Every chair squeaks",
      "Every sneeze sounds musical",
      "All socks mismatch",
      "All autocorrects become puns"
    ]
  },
  {
    "prompt": "What would a vampire order at a cafe in a cartoon?",
    "options": [
      "Tomato juice",
      "A midnight mocha",
      "Garlic-free toast",
      "A very dramatic tea"
    ]
  },
  {
    "prompt": "Which spooky compliment is the funniest?",
    "options": [
      "You're boo-tiful",
      "You have unearthly taste in music",
      "Your jokes are hauntingly good",
      "You're a legend in the afterparty"
    ]
  },
  {
    "prompt": "Pick a dramatic title for a bad day.",
    "options": [
      "The Great Sock Disaster",
      "Attack of the Homework",
      "The Wi-Fi Betrayal",
      "Revenge of the Alarm Clock"
    ]
  },
  {
    "prompt": "What is a funny harmless way to admit defeat in an argument?",
    "options": [
      "I surrender to the superior pun",
      "Fine, you win this episode",
      "I demand a snack break",
      "My brain has logged out"
    ]
  },
  {
    "prompt": "Which silly secret talent would impress a crush?",
    "options": [
      "Remembering obscure facts",
      "Making weird sound effects",
      "Drawing tiny cartoons",
      "Finding the perfect GIF"
    ]
  },
  {
    "prompt": "Choose the most adorable kind of awkwardness.",
    "options": [
      "Forgetting a word",
      "Waving at the wrong person",
      "Laughing at a silly pun",
      "Tripping over a sentence"
    ]
  },
  {
    "prompt": "What would a perfect shared playlist be called?",
    "options": [
      "Main Character Moments",
      "Certified Overthinkers",
      "Soft Hours",
      "Unexpectedly Good Songs"
    ]
  },
  {
    "prompt": "Which photo caption is best for a cute outing?",
    "options": [
      "Proof we left the house",
      "A little adventure",
      "The plot thickens",
      "Snack mission accomplished"
    ]
  },
  {
    "prompt": "Which style of confession suits a fictional character best?",
    "options": [
      "Straightforward and sincere",
      "A funny note",
      "A quiet conversation",
      "A song recommendation"
    ]
  },
  {
    "prompt": "Which fictional first-date disaster is funniest?",
    "options": [
      "Matching outfits by accident",
      "Ordering a ridiculously spicy dish",
      "Getting caught in light rain",
      "Both forgetting the movie time"
    ]
  },
  {
    "prompt": "What makes a simple walk special?",
    "options": [
      "Easy conversation",
      "A beautiful view",
      "Unexpected jokes",
      "A favorite street snack"
    ]
  },
  {
    "prompt": "What is the most wholesome flex?",
    "options": [
      "Making someone laugh",
      "Learning a new skill",
      "Staying calm",
      "Remembering to say thanks"
    ]
  },
  {
    "prompt": "Which flower would make a nice little gift?",
    "options": [
      "Sunflower",
      "Rose",
      "Daisy",
      "A handmade paper flower"
    ]
  },
  {
    "prompt": "Which is the best low-key way to show affection?",
    "options": [
      "A thoughtful check-in",
      "A shared playlist",
      "A sincere compliment",
      "Offering help"
    ]
  },
  {
    "prompt": "What would make a surprise invitation enjoyable?",
    "options": [
      "A clear plan",
      "A chance to say no",
      "A funny message",
      "Choosing the activity together"
    ]
  },
  {
    "prompt": "Which is the best way to celebrate a small achievement?",
    "options": [
      "A happy message",
      "A favorite treat",
      "A funny trophy drawing",
      "A little congratulations card"
    ]
  },
  {
    "prompt": "What would a cute fictional love letter start with?",
    "options": [
      "You make me laugh",
      "I have a confession",
      "Dear fellow snack enthusiast",
      "I hope this makes you smile"
    ]
  },
  {
    "prompt": "Pick a romantic atmosphere from a movie.",
    "options": [
      "Rain against the windows",
      "A street lit by lanterns",
      "A garden in spring",
      "A quiet moonlit terrace"
    ]
  },
  {
    "prompt": "Which is the most underrated charming habit?",
    "options": [
      "Listening without interrupting",
      "Laughing at yourself",
      "Saying please and thank you",
      "Keeping your word"
    ]
  },
  {
    "prompt": "What kind of surprise message is most likely to get a reply?",
    "options": [
      "A clever question",
      "A ridiculous pun",
      "A thoughtful wish",
      "A cute illustration"
    ]
  },
  {
    "prompt": "Which is the best way to respond when someone is nervous?",
    "options": [
      "Let them take their time",
      "Offer encouragement",
      "Ask if they'd like help",
      "Make a gentle joke if welcome"
    ]
  },
  {
    "prompt": "What's your favorite kind of banter?",
    "options": [
      "Quick comebacks",
      "Absurd hypotheticals",
      "Terrible puns",
      "Dry humor"
    ]
  },
  {
    "prompt": "Which fictional couple's inside joke would be funniest?",
    "options": [
      "A potato with a name",
      "A made-up secret handshake",
      "A cursed alarm tone",
      "A dramatic catchphrase"
    ]
  },
  {
    "prompt": "Choose a cute rainy-day plan.",
    "options": [
      "Browse a bookshop",
      "Make hot chocolate",
      "Watch a silly movie",
      "Draw little cartoons"
    ]
  },
  {
    "prompt": "What kind of romantic gesture feels overrated?",
    "options": [
      "Huge public declarations",
      "Expensive gifts",
      "Perfect matching outfits",
      "Elaborate surprise plans"
    ]
  },
  {
    "prompt": "Which harmless thing would be funniest to accidentally match?",
    "options": [
      "Phone wallpapers",
      "Terrible jokes",
      "Favorite snacks",
      "The same silly phrase"
    ]
  },
  {
    "prompt": "What's a good way to end a cute date in a story?",
    "options": [
      "Say it was lovely",
      "Make plans for another day",
      "Share one last joke",
      "Ask for a goodnight hug if welcome"
    ]
  },
  {
    "prompt": "Which is the best compliment for someone's sense of humor?",
    "options": [
      "Your timing is perfect",
      "You make me laugh at nothing",
      "That joke was criminally bad",
      "You should write a sitcom"
    ]
  },
  {
    "prompt": "What makes two characters fun to watch together?",
    "options": [
      "Their clever banter",
      "Their mutual respect",
      "Their funny differences",
      "How they encourage each other"
    ]
  }
]);
// Never reorder older question IDs: existing matches refer to their original indices.
const EXTRA_START=QUESTIONS.length;
QUESTIONS.push(...EXTRA_VIBE_QUESTIONS);
export const ACTIVE_QUESTION_COUNT=QUESTIONS.length-VIBE_QUESTION_START;
const ACTIVE_IDS=Array.from({length:ACTIVE_QUESTION_COUNT},(_,i)=>i+VIBE_QUESTION_START);
export type QuizState={id:string;questions:number[];round:number;answers:(number|null)[][];complete:boolean;usedQuestions?:number[]};
const validQuestion=(id:number)=>Number.isInteger(id)&&id>=VIBE_QUESTION_START&&id<QUESTIONS.length;
// One bounded random buffer per draw; no per-question network calls or random allocations.
function shuffle(pool:number[]){
 const random=crypto.getRandomValues(new Uint32Array(pool.length));
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(random[i]/4294967296*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 return pool;
}
// Prefer different scenario families within a match. When near exhaustion,
// use the remaining IDs even if their themes overlap. No unused ID is skipped
// permanently and no repeated ID enters a match.
function takeVaried(pool:number[],count:number,already:number[]=[]):number[]{
 const family=(id:number)=>id<EXTRA_START?`legacy-${id}`:`family-${Math.floor((id-EXTRA_START)/100)}`;
 const themes=new Set(already.map(family));const chosen:number[]=[];const deferred:number[]=[];
 for(const id of shuffle(pool)){
  const f=family(id);
  if(themes.has(f)){deferred.push(id);continue;}
  chosen.push(id);themes.add(f);
  if(chosen.length===count)return chosen;
 }
 return chosen.concat(deferred.slice(0,count-chosen.length));
}
export function newQuiz(previous?:QuizState):QuizState {
 // The same versioned D1 game row stores the deck and history atomically.
 const last=new Set((previous?.questions??[]).filter(validQuestion));
 const used=new Set([...(previous?.usedQuestions??[]),...last].filter(validQuestion));
 const questions=takeVaried(ACTIVE_IDS.filter(id=>!used.has(id)),ROUND_COUNT);
 if(questions.length<ROUND_COUNT){
  // Exhaust unused questions first. Carry the boundary match into the new
  // cycle, excluding the previous match from the immediate draw.
  used.clear();
  const selected=new Set(questions);
  questions.push(...takeVaried(ACTIVE_IDS.filter(id=>!last.has(id)&&!selected.has(id)),ROUND_COUNT-questions.length,questions));
 }
 questions.forEach(id=>used.add(id));
 return {id:crypto.randomUUID(),questions,usedQuestions:[...used],round:0,answers:Array.from({length:ROUND_COUNT},()=>[null,null]),complete:false};
}
export function answerQuiz(q:QuizState,side:number,action:any):void {
 if(q.complete||action.type!=='answer'||action.quizId!==q.id||action.round!==q.round||!Number.isInteger(action.choice)||action.choice<0||action.choice>=QUESTIONS[q.questions[q.round]].options.length||q.answers[q.round][side]!==null)throw new Error('Invalid quiz answer.');
 q.answers[q.round][side]=action.choice;
 if(q.answers[q.round].every(x=>x!==null)){
  if(q.round===q.questions.length-1)q.complete=true;
  else q.round++;
 }
}
export function quizView(q:QuizState,side:number){
 const completed=q.answers.filter(a=>a[0]!==null&&a[1]!==null).length;
 const matches=q.answers.filter(a=>a[0]!==null&&a[1]!==null&&a[0]===a[1]).length;
 return {id:q.id,round:q.round,total:q.questions.length,complete:q.complete,completed,matches,
  rounds:q.questions.slice(0,q.round+1).map((id,i)=>{
   const a=q.answers[i],revealed=a.every(x=>x!==null);
   return {...QUESTIONS[id],mine:a[side],partner:revealed?a[1-side]:null,partnerAnswered:a[1-side]!==null,revealed};
  })};
}
export function gomokuWin(board:number[],index:number):boolean{
 const n=GOMOKU_SIZE,v=board[index];if(!v)return false;
 const row=Math.floor(index/n),col=index%n;
 for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){
  let count=1;
  for(const sign of [-1,1])for(let j=1;j<n;j++){
   const r=row+dr*j*sign,c=col+dc*j*sign;
   if(r<0||r>=n||c<0||c>=n||board[r*n+c]!==v)break;count++;
  }
  if(count>=5)return true;
 }
 return false;
}
