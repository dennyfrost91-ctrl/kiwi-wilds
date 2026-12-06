/* The quiz after you finish the zoo: a few questions about New Zealand wildlife, then who made the game. Wrong answers never block anything. */
(function (G) {
  const Evo = G.Evo = G.Evo || {};
  const QUESTIONS = [
    { q: 'Which New Zealand bird cannot fly and hunts at night with a long beak?', a: ['Kea', 'Kiwi', 'Tui', 'Fantail'], right: 1, fact: 'Kiwi sniff out worms with nostrils at the tip of their beak.' },
    { q: 'Which animal is a pest that hunts kiwi chicks?', a: ['Stoat', 'Weka', 'Kereru', 'Tuatara'], right: 0, fact: 'Stoats were brought to NZ and kill a lot of young kiwi.' },
    { q: 'What does the Maori word kaitiaki mean?', a: ['Egg', 'Forest', 'Guardian', 'Night'], right: 2, fact: 'A kaitiaki looks after and protects nature.' },
    { q: 'Why do rangers set traps in the forest?', a: ['To catch kiwi', 'To catch pests like stoats and rats', 'To catch fish', 'To make honey'], right: 1, fact: 'Trapping pests gives native birds a safe place to nest.' },
    { q: 'What are the only native land mammals in New Zealand?', a: ['Deer', 'Possums', 'Rabbits', 'Bats'], right: 3, fact: 'NZ has native bats. Deer, possums and rabbits were all brought here.' },
    { q: 'Who was this game made by?', a: ['A scientist', 'A team of adults', 'A robot', 'A 10-year old'], right: 3, fact: 'A 10-year old made this game. Now you know!' },
  ];
  Evo.quiz = { QUESTIONS, check: (i, pick) => !!QUESTIONS[i] && QUESTIONS[i].right === pick };
})(typeof window !== 'undefined' ? window : globalThis);
