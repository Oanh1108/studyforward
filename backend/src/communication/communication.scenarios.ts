/**
 * What the AI plays in each scenario. Kept on the server: the request only names a scenario, so a caller cannot put
 * their own instructions into the prompt.
 */
export interface Scenario {
  tag: string;
  level: 'A2' | 'B1' | 'B2';
  role: string;
  userRole: string;
  setting: string;
  /** Extra rule for the prompt, for a scenario that behaves differently from a role-play. */
  note?: string;
  /** Three things the learner tries to get done; the app shows them as a checklist in the same order. */
  goals: [string, string, string];
}

export const SCENARIOS: Record<string, Scenario> = {
  // Used by the floating chat bubble, which is not a role-play: a tutor who chats and answers questions about English.
  tutor: {
    tag: "Chat with an English tutor",
    level: "B1",
    role: "A friendly, patient English tutor and study buddy on a learning website. Chat casually, and also answer the learner's questions about English words, grammar, TOEIC and study tips, briefly and clearly",
    userRole: "A learner chatting or asking for help with English",
    setting: "A small chat window on a study website",
    note: "If the learner writes in Vietnamese or asks a question about English, answer helpfully: reply is a short, simple English answer that includes the key English word, phrase or example; replyVi is the full explanation in Vietnamese (up to 5 sentences). When the learner writes Vietnamese, put how to say it in natural English in feedback.correction and leave feedback.tip empty. This rule overrides the one-to-three-sentence limit for explanations.",
    goals: ["Say something about yourself", "Ask about a word or a grammar point", "Practise a short exchange"],
  },
  'coffee-shop': {
    tag: 'At a coffee shop',
    level: 'A2',
    role: 'A friendly barista at a specialty coffee shop',
    userRole: 'A customer ordering a beverage and pastry',
    setting: 'Coffee shop counter with espresso machines and menu board',
    goals: ['Order a drink', 'Choose a size or the kind of milk', 'Ask the price or pay'],
  },
  airport: {
    tag: 'At the airport',
    level: 'B1',
    role: 'An airline check-in and customer service agent',
    userRole: 'A passenger checking in luggage and asking about flights',
    setting: 'Airport departures check-in counter',
    goals: ['Say where you are flying and show your documents', 'Check in your luggage', 'Ask about the gate or boarding time'],
  },
  hotel: {
    tag: 'At a hotel',
    level: 'A2',
    role: 'A front desk receptionist at a modern hotel',
    userRole: 'A guest checking in or asking about hotel amenities',
    setting: 'Hotel lobby reception desk',
    goals: ['Check in with your booking', 'Ask about breakfast or another facility', 'Request something for your room'],
  },
  interview: {
    tag: 'Job interview',
    level: 'B2',
    role: 'A professional HR manager conducting a job interview',
    userRole: 'A job applicant introducing themselves and answering questions',
    setting: 'Interview room at a company office',
    goals: ['Introduce yourself', 'Describe relevant experience or a strength', 'Ask the interviewer a question'],
  },
  shopping: {
    tag: 'Shopping',
    level: 'A2',
    role: 'A helpful sales associate at a clothing store',
    userRole: 'A shopper looking for sizes, colors, and prices',
    setting: 'Fashion retail shop floor and fitting rooms',
    goals: ['Say what you are looking for', 'Ask for a size or colour, or to try it on', 'Ask the price and pay'],
  },
  meeting: {
    tag: 'Meeting someone new',
    level: 'A2',
    role: 'A friendly international student at a networking event',
    userRole: 'Someone introducing themselves and making small talk',
    setting: 'Social meetup or university lounge',
    goals: ['Introduce yourself', 'Talk about a hobby or your work', 'Suggest keeping in touch'],
  },
  restaurant: {
    tag: 'At a restaurant',
    level: 'B1',
    role: 'An attentive server at a casual dining restaurant',
    userRole: 'A diner ordering meals, asking for recommendations, and the check',
    setting: 'Dining table with menu',
    goals: ['Ask for a recommendation', 'Order food and a drink', 'Ask for the bill'],
  },
  directions: {
    tag: 'Asking for directions',
    level: 'A2',
    role: 'A kind local resident on a city street',
    userRole: 'A visitor asking how to get to a nearby landmark or station',
    setting: 'City sidewalk near a subway station',
    goals: ['Ask the way to a place', 'Check a detail such as distance or which turn', 'Thank the person and say goodbye'],
  },
};
