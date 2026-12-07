// Shared, dependency-free rules. The Worker owns the canonical state.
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
export type QuizState={id:string;questions:number[];round:number;answers:(number|null)[][];complete:boolean};
export function newQuiz():QuizState {
 const pool=QUESTIONS.slice(VIBE_QUESTION_START).map((_,i)=>i+VIBE_QUESTION_START);
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 return {id:crypto.randomUUID(),questions:pool.slice(0,ROUND_COUNT),round:0,answers:Array.from({length:ROUND_COUNT},()=>[null,null]),complete:false};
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
