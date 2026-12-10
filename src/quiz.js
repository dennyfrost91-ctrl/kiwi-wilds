/* The quiz after you finish the zoo: a few questions about New Zealand wildlife, then who made the game. Wrong answers never block anything. */
(function (G) {
  const Evo = G.Evo = G.Evo || {};
  const QUESTIONS = [
    { q: 'A female kiwi lays an egg that can weigh about how much of her own body weight?', a: ['5%', '10%', '20%', '50%'], right: 2, fact: 'Up to about 20%. It is one of the biggest eggs for body size of any bird.' },
    { q: 'The kakapo is the heaviest in the world of which kind of bird?', a: ['Owl', 'Parrot', 'Pigeon', 'Eagle'], right: 1, fact: 'The kakapo is a flightless, night-time parrot and is critically endangered.' },
    { q: 'The tuatara looks like a lizard. About how long ago did its closest relatives die out everywhere else?', a: ['6 thousand years', '600 thousand years', '60 million years', '600 million years'], right: 2, fact: 'Tuatara are the last survivors of a group from the age of the dinosaurs.' },
    { q: 'Predator Free 2050 aims to remove which three pests from NZ?', a: ['Cats, dogs and sheep', 'Rats, stoats and possums', 'Rabbits, deer and pigs', 'Weka, kea and tui'], right: 1, fact: 'Rats, stoats and possums eat native birds, eggs and plants.' },
    { q: 'Which giant extinct bird hunted the moa?', a: ['Kea', 'Takahe', 'Haast\'s eagle', 'Kokako'], right: 2, fact: 'Haast\'s eagle was the largest eagle ever. It died out soon after the moa did.' },
    { q: 'Who was this game made by?', a: ['A scientist', 'A team of adults', 'A robot', 'A 10-year old'], right: 3, fact: 'A 10-year old made this game. Now you know!' },
  ];
  Evo.quiz = { QUESTIONS, check: (i, pick) => !!QUESTIONS[i] && QUESTIONS[i].right === pick };
})(typeof window !== 'undefined' ? window : globalThis);
