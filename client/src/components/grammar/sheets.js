/**
 * Cheat sheets: the same tables on the screen and in the PDF. A table's first
 * row is its heading; four columns are the most that fit on a phone.
 */
const IRREGULAR = `be was/were been ყოფნა|become became become გახდომა|begin began begun დაწყება|break broke broken გატეხვა|bring brought brought მოტანა|build built built აშენება|buy bought bought ყიდვა|catch caught caught დაჭერა|choose chose chosen არჩევა|come came come მოსვლა|cost cost cost ღირება|cut cut cut ჭრა|do did done კეთება|draw drew drawn ხატვა|drink drank drunk სმა|drive drove driven მართვა|eat ate eaten ჭამა|fall fell fallen ვარდნა|feel felt felt გრძნობა|fight fought fought ბრძოლა|find found found პოვნა|fly flew flown ფრენა|forget forgot forgotten დავიწყება|get got got მიღება|give gave given მიცემა|go went gone წასვლა|grow grew grown ზრდა|have had had ქონა|hear heard heard გაგონება|hide hid hidden დამალვა|hit hit hit დარტყმა|hold held held დაჭერა ხელში|hurt hurt hurt ტკენა|keep kept kept შენახვა|know knew known ცოდნა|leave left left დატოვება|lend lent lent თხოვება|let let let ნების დართვა|lose lost lost დაკარგვა|make made made გაკეთება|mean meant meant ნიშნავს|meet met met შეხვედრა|pay paid paid გადახდა|put put put დადება|read read read კითხვა|ride rode ridden ცხენით ან ველოსიპედით სიარული|ring rang rung რეკვა|rise rose risen აწევა|run ran run სირბილი|say said said თქმა|see saw seen ნახვა|sell sold sold გაყიდვა|send sent sent გაგზავნა|set set set დაყენება|show showed shown ჩვენება|shut shut shut დახურვა|sing sang sung სიმღერა|sit sat sat ჯდომა|sleep slept slept ძილი|speak spoke spoken ლაპარაკი|spend spent spent დახარჯვა|stand stood stood დგომა|steal stole stolen მოპარვა|swim swam swum ცურვა|take took taken აღება|teach taught taught სწავლება|tell told told თხრობა|think thought thought ფიქრი|throw threw thrown სროლა|understand understood understood გაგება|wake woke woken გაღვიძება|wear wore worn ტარება (ტანსაცმლის)|win won won მოგება|write wrote written წერა`
  .split('|').map((line) => { const [base, past, third, ...ka] = line.split(' '); return [base, past, third, ka.join(' ')]; });
const forms = (test) => [['Verb', 'Past', '3rd form', 'ქართულად'], ...IRREGULAR.filter(([a, b, c]) => test(a, b, c))];

const SHEETS = [
  {
    key: 'tenses', title: 'Tenses overview', titleKa: 'დროების მიმოხილვა', topics: ['present-simple-vs-continuous', 'past-simple', 'past-simple-vs-present-perfect', 'future-forms'],
    about: 'Ask two questions: when is it, and is it a fact, in progress, or linked to another moment?', aboutKa: 'დასვი ორი კითხვა: როდის ხდება და რას აღწერ — ფაქტს, პროცესს თუ კავშირს სხვა მომენტთან?',
    blocks: [
      { title: 'Present', ka: 'აწმყო', rows: [['Tense', 'Use', 'Example'], ['Simple', 'habits and facts', 'I work here.'], ['Continuous', 'now, or for a time', 'I’m working now.'], ['Perfect', 'past with a result now', 'I’ve worked in Riga.'], ['Perfect Continuous', 'how long, until now', 'I’ve been working since nine.']] },
      { title: 'Past', ka: 'წარსული', rows: [['Tense', 'Use', 'Example'], ['Simple', 'finished, at a finished time', 'I worked yesterday.'], ['Continuous', 'in progress at that moment', 'I was working at six.'], ['Perfect', 'before another past moment', 'I had worked there before.'], ['Perfect Continuous', 'how long, before that moment', 'I had been working for an hour.']] },
      { title: 'Future', ka: 'მომავალი', rows: [['Form', 'Use', 'Example'], ['will', 'decided now, promise, opinion', 'I’ll help you.'], ['going to', 'plan, or you can see it coming', 'I’m going to move.'], ['Present Continuous', 'arranged', 'I’m meeting Ana at five.'], ['Present Simple', 'timetable', 'The train leaves at 7:10.']] },
      { title: 'Time words that help', ka: 'დამხმარე სიტყვები', rows: [['Words', 'Usual tense'], ['usually, every day, often', 'Present Simple'], ['now, at the moment', 'Present Continuous'], ['yesterday, last week, ago, in 2020', 'Past Simple'], ['ever, never, just, already, yet', 'Present Perfect'], ['since Monday, for two years (until now)', 'Present Perfect (Continuous)'], ['by the time, before that', 'Past Perfect']] },
    ],
  },
  {
    key: 'formulas', title: 'Sentence formulas', titleKa: 'წინადადების ფორმულები', topics: ['word-order', 'question-formation', 'indirect-questions'],
    about: 'English shows who does what by the order of the words.', aboutKa: 'ინგლისურში სიტყვათა რიგი აჩვენებს, ვინ რას აკეთებს.',
    blocks: [
      { title: 'Statement', ka: 'მტკიცებითი წინადადება', rows: [['Order', 'Example'], ['subject + verb + object', 'Nino drinks tea.'], ['… + place + time', 'Nino drinks tea at home in the evening.'], ['subject + often + verb', 'Nino often drinks tea.'], ['be + often', 'Nino is often late.']] },
      { title: 'Negative', ka: 'უარყოფითი', rows: [['Formula', 'Example'], ['don’t / doesn’t + verb', 'He doesn’t work here.'], ['didn’t + verb', 'He didn’t work there.'], ['am / is / are + not', 'He isn’t working.'], ['have / has + not + 3rd form', 'He hasn’t finished.'], ['can / will / must + not + verb', 'He can’t come.']] },
      { title: 'Question', ka: 'კითხვითი', rows: [['Formula', 'Example'], ['Do / Does / Did + subject + verb?', 'Does he work here?'], ['Am / Is / Are + subject + -ing?', 'Is he working?'], ['Have / Has + subject + 3rd form?', 'Has he finished?'], ['Question word + do + subject + verb?', 'Where do you live?'], ['Who / What + verb? (asks for the subject)', 'Who called you?'], ['Could you tell me + subject + verb?', 'Could you tell me where it is?']] },
    ],
  },
  {
    key: 'modals', title: 'Modal verbs', titleKa: 'მოდალური ზმნები', topics: ['modal-verbs', 'modals-of-deduction', 'advanced-modals'],
    about: 'After a modal the verb has no to and no -s: she can swim. Only have to and ought to keep their to.', aboutKa: 'მოდალური ზმნის შემდეგ არც to იწერება და არც -s. გამონაკლისია have to და ought to.',
    blocks: [
      { title: 'What they say', ka: 'რას გამოხატავს', rows: [['Meaning', 'Modal', 'Example'], ['ability / შეძლება', 'can, could', 'I can drive.'], ['permission / ნებართვა', 'can, may', 'May I come in?'], ['polite request / თხოვნა', 'could, would', 'Could you help me?'], ['necessary / აუცილებელი', 'must, have to', 'I have to go.'], ['not necessary / საჭირო არ არის', 'don’t have to', 'You don’t have to wait.'], ['forbidden / აკრძალული', 'mustn’t, can’t', 'You mustn’t smoke here.'], ['advice / რჩევა', 'should', 'You should rest.'], ['possible / შესაძლებელი', 'may, might, could', 'It might rain.']] },
      { title: 'In the past', ka: 'წარსულში', rows: [['Now', 'Past'], ['can', 'could; was able to (one success)'], ['must, have to', 'had to'], ['should', 'should have + 3rd form'], ['may, might', 'might have + 3rd form']] },
      { title: 'How sure are you?', ka: 'რამდენად დარწმუნებული ხარ?', rows: [['Sure?', 'Now', 'Past'], ['almost sure: yes', 'He must be home.', 'He must have left.'], ['not sure', 'He might be home.', 'He might have left.'], ['almost sure: no', 'He can’t be home.', 'He can’t have left.']] },
    ],
  },
  {
    key: 'conditionals', title: 'Conditionals and wishes', titleKa: 'პირობითი წინადადებები', topics: ['conditionals-zero-first', 'conditionals-second-third', 'mixed-conditionals', 'wish'],
    about: 'The part with if has no will and no would.', aboutKa: 'if-იან ნაწილში will და would არ იწერება.',
    blocks: [
      { title: 'The types', ka: 'ტიპები', rows: [['Type', 'Condition', 'Result'], ['0: always true', 'If you heat ice,', 'it melts.'], ['1: possible', 'If it rains,', 'we’ll stay in.'], ['2: imaginary now', 'If I had time,', 'I’d help.'], ['3: too late', 'If I had known,', 'I would have come.'], ['mixed: past, result now', 'If I had slept,', 'I wouldn’t be tired.']] },
      { title: 'Instead of if', ka: 'if-ის ნაცვლად', rows: [['Word', 'Example'], ['unless = if not', 'I won’t go unless you come.'], ['when = it will happen', 'I’ll call when I arrive.'], ['as long as', 'You can stay as long as you’re quiet.'], ['in case', 'Take a coat in case it’s cold.']] },
      { title: 'I wish', ka: 'ნეტავ', rows: [['About', 'Form', 'Example'], ['now', 'past', 'I wish I had a garden.'], ['the past', 'had + 3rd form', 'I wish I had asked.'], ['somebody’s behaviour', 'would', 'I wish he would listen.']] },
    ],
  },
  {
    key: 'passive', title: 'The passive', titleKa: 'ვნებითი გვარი', topics: ['passive-voice', 'have-something-done'],
    about: 'be + the third form. Only be changes with the tense.', aboutKa: 'be + ზმნის მესამე ფორმა. დროის მიხედვით მხოლოდ be იცვლება.',
    blocks: [
      { title: 'In every tense', ka: 'ყველა დროში', rows: [['Tense', 'Active', 'Passive'], ['Present Simple', 'They clean it.', 'It is cleaned.'], ['Present Continuous', 'They are cleaning it.', 'It is being cleaned.'], ['Past Simple', 'They cleaned it.', 'It was cleaned.'], ['Past Continuous', 'They were cleaning it.', 'It was being cleaned.'], ['Present Perfect', 'They have cleaned it.', 'It has been cleaned.'], ['Past Perfect', 'They had cleaned it.', 'It had been cleaned.'], ['will', 'They will clean it.', 'It will be cleaned.'], ['modal', 'They must clean it.', 'It must be cleaned.']] },
      { title: 'Good to know', ka: 'გახსოვდეს', lines: ['Use by only when it matters who did it: It was written by a student.', 'No passive for happen, arrive, disappear.', 'Somebody does it for you: I had my car repaired.', 'Two objects: She was given a prize.'] },
    ],
  },
  {
    key: 'reported', title: 'Reported speech', titleKa: 'ირიბი თქმა', topics: ['reported-speech', 'indirect-questions'],
    about: 'After said, told and asked, the tense usually goes one step back.', aboutKa: 'said, told, asked-ის შემდეგ დრო, როგორც წესი, ერთი ნაბიჯით უკან იწევს.',
    blocks: [
      { title: 'Tenses', ka: 'დროები', rows: [['Direct', 'Reported'], ['“I work.”', 'He said he worked.'], ['“I’m working.”', 'He said he was working.'], ['“I worked.” “I’ve worked.”', 'He said he had worked.'], ['“I’ll work.”', 'He said he would work.'], ['“I can work.”', 'He said he could work.'], ['“I must work.”', 'He said he had to work.']] },
      { title: 'Questions and requests', ka: 'კითხვა და თხოვნა', rows: [['Direct', 'Reported'], ['“Are you ready?”', 'She asked if I was ready.'], ['“Where do you live?”', 'She asked where I lived.'], ['“Wait!”', 'She told me to wait.'], ['“Please don’t go.”', 'She asked me not to go.']] },
      { title: 'Words that change', ka: 'სიტყვები, რომლებიც იცვლება', rows: [['Direct', 'Reported'], ['today', 'that day'], ['tomorrow', 'the next day'], ['yesterday', 'the day before'], ['here', 'there'], ['this', 'that']] },
      { title: 'say or tell', ka: 'say თუ tell', lines: ['say something: He said (that) he was ill.', 'tell somebody something: He told me (that) he was ill.'] },
    ],
  },
  {
    key: 'articles-prepositions', title: 'Articles and prepositions', titleKa: 'არტიკლები და წინდებულები', topics: ['articles', 'countable-nouns', 'prepositions'],
    about: 'Article: does the listener know which one? Preposition: a point, a line or surface, or a space?', aboutKa: 'არტიკლი: იცის მსმენელმა, რომელზე ლაპარაკობ? წინდებული: წერტილია, ზედაპირი თუ სივრცე?',
    blocks: [
      { title: 'Articles', ka: 'არტიკლები', rows: [['Article', 'When', 'Example'], ['a / an', 'one of many, new', 'I saw a dog.'], ['a / an', 'jobs', 'She’s a nurse.'], ['the', 'you both know which', 'The dog was hungry.'], ['the', 'only one, superlatives', 'the sun, the best'], ['nothing', 'things in general', 'Dogs like meat.'], ['nothing', 'most names and meals', 'Georgia, have lunch']] },
      { title: 'at, on, in', ka: 'დრო და ადგილი', rows: [['', 'Time', 'Place'], ['at', 'at six, at night', 'at the door, at work'], ['on', 'on Monday, on 5 May', 'on the table, on a page'], ['in', 'in June, in 2020, in the morning', 'in a box, in Tbilisi']] },
      { title: 'Verb or adjective + preposition', ka: 'მყარი წყვილები', rows: [['English', 'ქართულად'], ['depend on', 'დამოკიდებულია'], ['wait for', 'ლოდინი'], ['listen to', 'მოსმენა'], ['look for', 'ძებნა'], ['agree with', 'დათანხმება'], ['apologise for', 'მობოდიშება'], ['good at', 'კარგად გამოსდის'], ['afraid of', 'ეშინია'], ['interested in', 'დაინტერესებული'], ['responsible for', 'პასუხისმგებელი']] },
    ],
  },
  {
    key: 'word-forms', title: 'Pronouns, adjectives and adverbs', titleKa: 'ნაცვალსახელები, ზედსართავები და ზმნიზედები', topics: ['pronouns', 'adjectives-adverbs', 'comparatives'],
    about: 'What is it like? Adjective. How is it done? Adverb. Whose is it? my with a noun, mine alone.', aboutKa: 'როგორია? — ზედსართავი. როგორ კეთდება? — ზმნიზედა. ვისია? — my არსებით სახელთან, mine მარტო.',
    blocks: [
      { title: 'Pronouns', ka: 'ნაცვალსახელები', rows: [['Before the verb', 'After it', '+ noun', 'Alone'], ['I', 'me', 'my', 'mine'], ['you', 'you', 'your', 'yours'], ['he', 'him', 'his', 'his'], ['she', 'her', 'her', 'hers'], ['it', 'it', 'its', '–'], ['we', 'us', 'our', 'ours'], ['they', 'them', 'their', 'theirs']] },
      { title: 'Adjective to adverb', ka: 'ზედსართავიდან ზმნიზედამდე', rows: [['Adjective', 'Adverb', 'Example'], ['slow', 'slowly', 'Speak slowly.'], ['easy', 'easily', 'I found it easily.'], ['good', 'well', 'She cooks well.'], ['fast, hard, late', 'the same', 'He works hard.']] },
      { title: 'Good to know', ka: 'გახსოვდეს', lines: ['be, look, feel, sound, smell, taste + adjective: It smells good.', 'hardly = almost not, lately = recently.', 'I’m bored (feeling). The film is boring (reason).', 'each other = ერთმანეთი, themselves = საკუთარი თავი.'] },
    ],
  },
  {
    key: 'advanced', title: 'Advanced structures', titleKa: 'რთული კონსტრუქციები', topics: ['emphasis', 'cleft-sentences', 'participle-clauses', 'inversion', 'formal-structures'],
    about: 'They change the weight or the style of a sentence, not the facts. In conversation use them sparingly.', aboutKa: 'ეს კონსტრუქციები წინადადების ხაზგასმას ან სტილს ცვლის და არა ფაქტებს. საუბარში იშვიათად გამოიყენე.',
    blocks: [
      { title: 'Emphasis', ka: 'ხაზგასმა', rows: [['Neutral', 'Stronger'], ['I like it.', 'I do like it.'], ['a very nice day', 'such a nice day'], ['Ana called.', 'It was Ana who called.'], ['I need time.', 'What I need is time.'], ['I have never seen this.', 'Never have I seen this.']] },
      { title: 'Shorter', ka: 'მოკლედ', rows: [['Full', 'Participle'], ['Because I felt ill, I left.', 'Feeling ill, I left.'], ['After I had eaten, I left.', 'Having eaten, I left.'], ['It was built in 1900, and …', 'Built in 1900, it …'], ['the man who is waiting', 'the man waiting']] },
      { title: 'More formal', ka: 'უფრო ოფიციალურად', rows: [['Everyday', 'Formal'], ['People say he’s rich.', 'He is said to be rich.'], ['If you need help, …', 'Should you need help, …'], ['If I had known, …', 'Had I known, …'], ['Can you send it?', 'I would be grateful if you could send it.'], ['He should wait.', 'I recommend that he wait.']] },
    ],
  },
  {
    key: 'joining', title: 'Joining ideas', titleKa: 'აზრების დაკავშირება', topics: ['linking-words', 'purpose', 'time-clauses', 'formal-linkers', 'if-alternatives'],
    about: 'First look at what follows: a whole sentence, a noun, or a new sentence?', aboutKa: 'ჯერ ნახე, რა მოსდევს: მთელი წინადადება, არსებითი სახელი თუ ახალი წინადადება?',
    blocks: [
      { title: 'By meaning', ka: 'მნიშვნელობის მიხედვით', rows: [['Meaning', '+ sentence', '+ noun or -ing', 'New sentence'], ['contrast', 'although, whereas', 'despite, in spite of', 'However, …'], ['reason', 'because, as, since', 'because of, owing to', '–'], ['result', 'so', '–', 'Therefore, …'], ['adding', 'and', 'in addition to', 'Furthermore, …'], ['purpose', 'so that', 'for', '–']] },
      { title: 'Time and condition', ka: 'დრო და პირობა', rows: [['Word', 'Example'], ['when, as soon as + present', 'I’ll call when I arrive.'], ['by the time', 'By the time we came, he had left.'], ['until = all the time up to', 'Wait until I come back.'], ['by = not later than', 'Finish it by Friday.'], ['unless = if not', 'We’ll go unless it rains.'], ['in case = to be ready', 'Take water in case you get thirsty.'], ['otherwise = if not, then', 'Hurry, otherwise we’ll be late.']] },
    ],
  },
  {
    key: 'verb-patterns', title: 'to, -ing or nothing', titleKa: 'to, -ing თუ არაფერი', topics: ['gerund-infinitive', 'verb-object-verb', 'ing-to-meaning', 'reporting-verbs', 'preparatory-it'],
    about: 'The first verb decides the form of the second one. Learn them as a pair.', aboutKa: 'მეორე ზმნის ფორმას პირველი ზმნა წყვეტს. ისწავლე წყვილებად.',
    blocks: [
      { title: 'Verb + verb', ka: 'ზმნა + ზმნა', rows: [['Pattern', 'Verbs', 'Example'], ['+ to do', 'want, hope, decide, offer, refuse, promise', 'She offered to help.'], ['+ doing', 'enjoy, avoid, finish, suggest, admit, deny', 'He admitted lying.'], ['+ person + to do', 'want, ask, tell, advise, remind, warn', 'I want you to stay.'], ['+ person + do', 'let, make', 'Let me see.'], ['preposition + doing', 'insist on, apologise for, good at', 'He insisted on paying.']] },
      { title: 'Two meanings', ka: 'ორი მნიშვნელობა', rows: [['Verb', '+ doing', '+ to do'], ['remember', 'a memory', 'a task'], ['stop', 'it’s over', 'a pause for it'], ['try', 'an experiment', 'an effort'], ['go on', 'the same again', 'the next step']] },
      { title: 'It …', ka: 'it-ით დაწყებული', rows: [['Beginning', 'Then'], ['It’s easy, hard, important', 'to do'], ['It’s worth, It’s no use', 'doing'], ['There’s no point in', 'doing'], ['It takes (me) an hour', 'to do'], ['It’s time (we)', 'to do (we did)']] },
    ],
  },
  {
    key: 'conversation', title: 'Natural conversation', titleKa: 'ბუნებრივი საუბარი', topics: ['spoken-reductions', 'spoken-fillers', 'tags-short-answers', 'ellipsis'],
    about: 'For listening and for friends. In exams and at work write the full forms.', aboutKa: 'მოსასმენად და მეგობრებთან. გამოცდაზე და სამსახურში სრული ფორმები დაწერე.',
    blocks: [
      { title: 'You hear, you write', ka: 'გესმის და წერ', rows: [['You hear', 'You write'], ['gonna', 'going to'], ['wanna', 'want to'], ['gotta', 'have got to'], ['dunno', 'don’t know'], ['lemme', 'let me'], ['should’ve (“should of”)', 'should have']] },
      { title: 'Short answers', ka: 'მოკლე პასუხები', rows: [['You want to say', 'Say'], ['მეც', 'So do I. / Me too.'], ['არც მე', 'Neither do I. / Me neither.'], ['ვფიქრობ, კი', 'I think so.'], ['იმედია, არა', 'I hope not.'], ['სიამოვნებით', 'I’d love to.']] },
      { title: 'Keeping the talk going', ka: 'საუბრის გაგრძელება', rows: [['To', 'Say'], ['win time', 'Well, let me think …'], ['explain again', 'I mean, …'], ['change the topic', 'By the way, …'], ['go back', 'Anyway, …'], ['be vague', '… or something, … and stuff like that']] },
    ],
  },
  {
    key: 'work', title: 'English at work', titleKa: 'ინგლისური სამსახურში', topics: ['work-emails', 'work-updates', 'numbers-trends'],
    about: 'The longer the request, the more polite it sounds.', aboutKa: 'რაც უფრო გრძელია თხოვნა, მით უფრო თავაზიანად ჟღერს.',
    blocks: [
      { title: 'Emails', ka: 'წერილები', rows: [['Moment', 'Sentence'], ['open', 'I’m writing to ask about …'], ['ask', 'Could you please send me …?'], ['attach', 'Please find attached …'], ['bad news', 'I’m afraid we won’t be able to …'], ['remind', 'I’m just following up on …'], ['close', 'I look forward to hearing from you.']] },
      { title: 'Meetings', ka: 'შეხვედრები', rows: [['Moment', 'Sentence'], ['done', 'We’ve finished the first part.'], ['going on', 'We’re still waiting for …'], ['deadline', 'I’ll send it by Friday.'], ['disagree', 'I see your point, but …'], ['late', 'We’re slightly behind schedule.']] },
      { title: 'Numbers', ka: 'რიცხვები', rows: [['Use', 'Example'], ['by = the difference', 'Sales rose by 10%.'], ['from … to', 'Sales rose from 50 to 55.'], ['a rise, a fall + in', 'a sharp fall in sales'], ['rise: no object', 'Prices rose.'], ['raise + object', 'They raised prices.']] },
    ],
  },
  {
    key: 'qa', title: 'QA and IT', titleKa: 'QA და IT', topics: ['bug-reports', 'standup-tenses', 'requirements-modals', 'cause-effect'],
    about: 'Each part of a report has its own verb form.', aboutKa: 'ანგარიშის ყოველ ნაწილს თავისი ზმნის ფორმა აქვს.',
    blocks: [
      { title: 'A bug report', ka: 'შეცდომის აღწერა', rows: [['Part', 'Form', 'Example'], ['Steps', 'imperative', 'Open the form. Click “Save”.'], ['Expected', 'should', 'The form should close.'], ['Actual', 'Present Simple', 'The form stays open.'], ['When', 'when, if + present', 'It happens when I scroll.']] },
      { title: 'A stand-up', ka: 'დილის შეხვედრა', rows: [['Part', 'Sentence'], ['yesterday', 'I fixed two bugs.'], ['today', 'I’m going to test the search.'], ['still', 'I’m still working on the report.'], ['blocker', 'I’m blocked by a missing password.']] },
      { title: 'Requirements', ka: 'მოთხოვნები', rows: [['Word', 'Meaning', 'ქართულად'], ['must, shall', 'required', 'აუცილებელია'], ['must not', 'forbidden', 'აკრძალულია'], ['should', 'recommended', 'სასურველია'], ['may', 'optional', 'შესაძლებელია'], ['doesn’t have to', 'not necessary', 'საჭირო არ არის']] },
      { title: 'Cause and effect', ka: 'მიზეზი და შედეგი', rows: [['Cause first', 'Result first'], ['X caused Y.', 'Y was caused by X.'], ['X led to Y.', 'Y was due to X.'], ['X resulted in Y.', 'Y resulted from X.']] },
    ],
  },
  {
    key: 'interview', title: 'Job interview', titleKa: 'გასაუბრება', topics: ['interview-experience', 'star-answers', 'interview-hypothetical'],
    about: 'Still true: perfect. Finished: past. Imagined: would.', aboutKa: 'დღემდე გრძელდება: perfect. დასრულდა: past. წარმოსახვითია: would.',
    blocks: [
      { title: 'About you', ka: 'შენ შესახებ', rows: [['You talk about', 'Sentence'], ['your job now', 'I’m a tester at a travel company.'], ['since when', 'I’ve been working there for three years.'], ['a finished job', 'Before that I worked for a bank.'], ['your duties', 'I’m responsible for testing …'], ['your skills', 'I have experience in working with …'], ['the future', 'I’d like to learn more about …']] },
      { title: 'A success story', ka: 'წარმატების ისტორია', rows: [['Part', 'Form', 'Start'], ['Situation', 'was doing, had done', 'We were preparing …'], ['Task', 'had to', 'I had to …'], ['Action', 'Past Simple, I', 'First I called …'], ['Result', 'Past, then perfect', 'As a result, … Since then I’ve …']] },
      { title: 'What would you do if …?', ka: 'რას იზამდით, რომ …?', rows: [['Step', 'Sentence'], ['the case', 'If a client were angry, …'], ['first', '… I’d listen first.'], ['then', 'Then I’d offer a solution.'], ['if not', 'If that didn’t help, I’d ask my manager.']] },
    ],
  },
  {
    key: 'irregular-verbs', title: 'Irregular verbs', titleKa: 'არაწესიერი ზმნები', topics: ['past-simple', 'past-simple-vs-present-perfect'],
    about: `The ${IRREGULAR.length} you need most, grouped by pattern.`, aboutKa: `${IRREGULAR.length} ყველაზე საჭირო ზმნა, დაჯგუფებული ფორმების მიხედვით.`,
    blocks: [
      { title: 'All three the same', ka: 'სამივე ფორმა ერთნაირია (read იცვლის გამოთქმას: /red/)', rows: forms((a, b, c) => a === b && b === c) },
      { title: 'Second and third the same', ka: 'მეორე და მესამე ფორმა ერთნაირია', rows: forms((a, b, c) => a !== b && b === c) },
      { title: 'All different, or the third like the first', ka: 'სხვადასხვა, ან მესამე ფორმა პირველს ჰგავს', rows: forms((a, b, c) => b !== c) },
    ],
  },
  {
    key: 'common-mistakes', title: 'Common mistakes', titleKa: 'ხშირი შეცდომები', topics: ['georgian-articles-subjects', 'georgian-prepositions', 'georgian-tenses-order'],
    about: 'Mistakes that Georgian speakers often make, because Georgian says it differently.', aboutKa: 'შეცდომები, რომლებსაც ქართულად მოლაპარაკეები ხშირად უშვებენ, რადგან ქართულში სხვანაირად ითქმის.',
    blocks: [
      { title: 'Verbs', ka: 'ზმნები', rows: [['Wrong', 'Right'], ['I know him since school.', 'I’ve known him since school.'], ['I am working here for two years.', 'I’ve been working here for two years.'], ['She work here.', 'She works here.'], ['I didn’t went.', 'I didn’t go.'], ['When I will come, I’ll call.', 'When I come, I’ll call.'], ['I want that you help.', 'I want you to help.']] },
      { title: 'Small words', ka: 'მცირე სიტყვები', rows: [['Wrong', 'Right'], ['I have question.', 'I have a question.'], ['The life is short.', 'Life is short.'], ['I’m waiting you.', 'I’m waiting for you.'], ['We discussed about it.', 'We discussed it.'], ['She said me the truth.', 'She told me the truth.'], ['many advices', 'a lot of advice']] },
      { title: 'Order', ka: 'სიტყვათა რიგი', rows: [['Wrong', 'Right'], ['I like very much tea.', 'I like tea very much.'], ['What means this?', 'What does this mean?'], ['Do you know where is it?', 'Do you know where it is?'], ['Is raining.', 'It’s raining.'], ['He goes always by bus.', 'He always goes by bus.']] },
    ],
  },
];
export default SHEETS;

/** A topic's explanation in the shape of a sheet, for its PDF. */
export function topicSheet({ topic, lesson, guide }, plainText) {
  const example = (text) => plainText(text);
  return {
    key: topic.slug, title: topic.title, titleKa: guide.titleKa, about: guide.objective, aboutKa: lesson.georgian,
    blocks: [
      { title: 'When to use it', rows: [['Use', 'ქართულად', 'Example'], ...guide.use.map((u) => [u.en, u.ka, example(u.example)])] },
      { title: 'When not to', lines: guide.avoid.flatMap((a) => [`${a.en} ${a.instead}`, a.ka]) },
      { title: 'Forms', rows: [['Form', 'Formula', 'Example'], ...guide.forms.map((f) => [f.name, example(f.formula), f.examples.map(example).join(' ')])] },
      ...guide.visuals.filter((v) => v.rows).map((v) => ({ title: v.title, note: v.caption, rows: v.rows })),
      { title: 'Examples', rows: [['English', 'ქართულად'], ...guide.examples.map((e) => [e.en, e.ka])] },
      { title: 'Common mistakes', rows: [['Wrong', 'Right', 'Why'], ...guide.mistakes.map((m) => [m.wrong, m.right, m.why])] },
      ...(lesson.exceptions?.length ? [{ title: 'Exceptions', lines: lesson.exceptions }] : []),
      ...guide.details.map((d) => ({ title: d.title, note: d.text })),
    ],
  };
}
