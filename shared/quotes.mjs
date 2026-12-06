// Own Portuguese translations of short excerpts from public-domain philosophical works.
// Stable IDs preserve a day's selection across restarts and future catalogue updates.
const sources={
  epictetus:'https://classics.mit.edu/Epictetus/epicench.html',
  aurelius4:'https://classics.mit.edu/Antoninus/meditations.4.four.html',
  aurelius6:'https://classics.mit.edu/Antoninus/meditations.6.six.html',
  confucius:'https://classics.mit.edu/Confucius/analects.1.1.html',
  epicurus:'https://classics.mit.edu/Epicurus/menoec.html',
  seneca:'https://en.wikisource.org/wiki/Moral_letters_to_Lucilius/Letter_',
  aristotle:'https://classics.mit.edu/Aristotle/nicomachaen.2.ii.html',
};
const groups=[
  ['Epicteto',sources.epictetus,[
    ['epictetus-1','Algumas coisas dependem de nós; outras, não.','Manual, 1'],
    ['epictetus-5','O que perturba as pessoas não são as coisas, mas seus juízos sobre elas.','Manual, 5'],
    ['epictetus-8','Não exija que os acontecimentos sigam seus desejos; deseje que aconteçam como acontecem.','Manual, 8'],
    ['epictetus-10','Diante de cada acontecimento, pergunte que capacidade você tem para fazer bom uso dele.','Manual, 10'],
    ['epictetus-33','Escolha para si uma conduta que possa manter tanto a sós quanto em companhia.','Manual, 33'],
    ['epictetus-46','Não se proclame filósofo: aja de acordo com os princípios que aprendeu.','Manual, 46'],
  ]],
  ['Marco Aurélio',sources.aurelius4,[
    ['aurelius-4-2','Não pratique nenhuma ação sem um propósito.','Meditações, IV, 2'],
    ['aurelius-4-3','Você pode, quando quiser, recolher-se dentro de si mesmo.','Meditações, IV, 3'],
    ['aurelius-4-11','Não veja as coisas como querem que você as veja; veja-as como realmente são.','Meditações, IV, 11'],
    ['aurelius-4-17','Enquanto você vive e enquanto está em seu poder, seja bom.','Meditações, IV, 17'],
    ['aurelius-6-6','A melhor vingança é não se tornar semelhante a quem praticou a injustiça.','Meditações, VI, 6',sources.aurelius6],
    ['aurelius-6-3','Olhe para dentro; não deixe escapar a natureza nem o valor de coisa alguma.','Meditações, VI, 3',sources.aurelius6],
  ]],
  ['Confúcio',sources.confucius,[
    ['confucius-1-1','Não é uma alegria aprender e praticar constantemente o que se aprendeu?','Analectos, I, 1'],
    ['confucius-1-8','Quando tiver defeitos, não tenha medo de abandoná-los.','Analectos, I, 8'],
    ['confucius-2-11','Revisitar o que se aprendeu e descobrir o novo permite ensinar aos outros.','Analectos, II, 11'],
    ['confucius-2-13','Primeiro aja; depois, deixe suas palavras acompanharem suas ações.','Analectos, II, 13'],
    ['confucius-2-15','Aprender sem pensar é trabalho perdido; pensar sem aprender é perigoso.','Analectos, II, 15'],
    ['confucius-2-17','Saber o que você sabe e reconhecer o que não sabe: isso é conhecimento.','Analectos, II, 17'],
  ]],
  ['Epicuro',sources.epicurus,[
    ['epicurus-122','Nunca é cedo nem tarde demais para cuidar da saúde da alma.','Carta a Meneceu, 122'],
    ['epicurus-127','O futuro não é inteiramente nosso, nem inteiramente alheio a nós.','Carta a Meneceu, 127'],
    ['epicurus-129','Nem todo prazer deve ser escolhido, assim como nem toda dor deve ser evitada.','Carta a Meneceu, 129'],
    ['epicurus-130','A autossuficiência é um grande bem: não para ter sempre pouco, mas para contentar-se com pouco quando necessário.','Carta a Meneceu, 130'],
    ['epicurus-131','O pão e a água proporcionam o mais alto prazer quando oferecidos a quem deles necessita.','Carta a Meneceu, 131'],
    ['epicurus-132','A prudência é o princípio e o maior bem de todas essas coisas.','Carta a Meneceu, 132'],
  ]],
  ['Sêneca',sources.seneca,[
    ['seneca-1-2','Enquanto adiamos, a vida passa.','Cartas a Lucílio, 1, 2',sources.seneca+'1'],
    ['seneca-7-8','Enquanto ensinamos, aprendemos.','Cartas a Lucílio, 7, 8',sources.seneca+'7'],
    ['seneca-13-4','Sofremos mais frequentemente na imaginação do que na realidade.','Cartas a Lucílio, 13, 4',sources.seneca+'13'],
    ['seneca-20-2','A filosofia nos ensina a agir, não a falar.','Cartas a Lucílio, 20, 2',sources.seneca+'20'],
    ['seneca-1-3','Nada é nosso, exceto o tempo.','Cartas a Lucílio, 1, 3',sources.seneca+'1'],
    ['seneca-20-1','Prove suas palavras com suas ações.','Cartas a Lucílio, 20, 1',sources.seneca+'20'],
  ]],
  ['Aristóteles',sources.aristotle,[
    ['aristotle-2-1-learning','O que precisamos aprender a fazer, aprendemos fazendo.','Ética a Nicômaco, II, 1'],
    ['aristotle-2-1-justice','Tornamo-nos justos praticando ações justas.','Ética a Nicômaco, II, 1'],
  ]],
];
export const QUOTES=Object.freeze(Array.from({length:6},(_,i)=>groups.flatMap(([author,source,quotes])=>{
  const row=quotes[i];return row?[Object.freeze({id:row[0],text:row[1],author,work:row[2],source:row[3]||source})]:[];
})).flat());

export function quoteDay(now=Date.now()){
  const d=new Date(now),year=d.getFullYear(),month=d.getMonth(),day=d.getDate();
  return {date:`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,ordinal:Math.floor(Date.UTC(year,month,day)/86400000)};
}
