import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

const apiBase = String.fromEnvironment('API_BASE',
    defaultValue: 'https://rankup-mcq.vercel.app/api');
const black = Color(0xFF111111);
const red = Color(0xFFE53935);

void main() => runApp(const RankUpApp());

class RankUpApp extends StatelessWidget {
  const RankUpApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'RankUp MCQ',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          useMaterial3: true,
          colorScheme: ColorScheme.fromSeed(seedColor: black),
          scaffoldBackgroundColor: const Color(0xFFF6F6F6),
          appBarTheme: const AppBarTheme(
              backgroundColor: Colors.white,
              foregroundColor: black,
              elevation: 0),
          cardTheme: CardTheme(
              color: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(18),
                  side: const BorderSide(color: Color(0xFFE7E7E7)))),
        ),
        home: const GatePage(),
      );
}

class Question {
  final String category, subject, chapter, text, explanation;
  final List<String> options;
  final int correct;
  const Question(this.category, this.subject, this.text, this.options,
      this.correct, this.explanation, [this.chapter = 'অধ্যায় ১']);
  factory Question.fromJson(Map<String, dynamic> j) => Question(
        '${j['category'] ?? ''}',
        '${j['subject'] ?? ''}',
        '${j['question'] ?? j['text'] ?? ''}',
        (j['options'] as List).map((e) => '$e').toList(),
        ((j['correct'] ?? j['correctIndex'] ?? j['correct_index']) as num).toInt(),
        '${j['explanation'] ?? ''}',
        '${j['chapter'] ?? ''}',
      );
}

const sampleQuestions = <Question>[
  // SSC
  Question('SSC','Bangla','বাংলা বর্ণমালায় মোট বর্ণ কয়টি?',['৪৯টি','৫০টি','৫১টি','৫২টি'],1,'স্বরবর্ণ ১১ + ব্যঞ্জনবর্ণ ৩৯ = ৫০টি।'),
  Question('SSC','Math','x² = 49 হলে x = ?',['৫','৬','৭','৮'],2,'৭×৭=৪৯।'),
  Question('SSC','English','Synonym of "Happy"?',['Sad','Joyful','Angry','Tired'],1,'Joyful মানে আনন্দিত।'),
  Question('SSC','Science','পানির রাসায়নিক সংকেত কোনটি?',['CO₂','H₂O','O₂','NaCl'],1,'H₂O।'),
  Question('SSC','Bangladesh','বাংলাদেশের জাতীয় ফুল কোনটি?',['গোলাপ','শাপলা','জবা','সূর্যমুখী'],1,'শাপলা।'),
  Question('SSC','Math','১২ × ৮ = ?',['৮৪','৯৬','১০৮','৭২'],1,'১২×৮=৯৬।'),
  Question('SSC','ICT','কম্পিউটারের মস্তিষ্ক কোনটি?',['RAM','CPU','Monitor','Keyboard'],1,'CPU।'),
  Question('SSC','Bangla','"অপরিচিতা" গল্পের লেখক কে?',['কাজী নজরুল','রবীন্দ্রনাথ ঠাকুর','শরৎচন্দ্র','মানিক বন্দ্যোপাধ্যায়'],1,'রবীন্দ্রনাথ ঠাকুর।'),
  Question('SSC','Science','সূর্যের নিকটতম গ্রহ কোনটি?',['শুক্র','পৃথিবী','বুধ','মঙ্গল'],2,'বুধ।'),
  Question('SSC','English','He ___ to school every day.',['go','goes','going','gone'],1,'Third person singular-এ goes।'),
  // HSC
  Question('HSC','Physics','বলের SI একক কোনটি?',['Joule','Newton','Watt','Pascal'],1,'Newton।'),
  Question('HSC','Chemistry','pH 7 মানে দ্রবণটি—',['অম্লীয়','ক্ষারীয়','নিরপেক্ষ','লবণাক্ত'],2,'pH 7 নিরপেক্ষ।'),
  Question('HSC','Biology','কোষের পাওয়ার হাউস কোনটি?',['Nucleus','Ribosome','Mitochondria','Golgi'],2,'Mitochondria।'),
  Question('HSC','Math','d/dx (x³) = ?',['x²','2x²','3x²','3x'],2,'Power rule।'),
  Question('HSC','Bangla','"বিদ্রোহী" কবিতার কবি কে?',['রবীন্দ্রনাথ','কাজী নজরুল ইসলাম','জসীমউদ্দীন','সুকান্ত'],1,'কাজী নজরুল ইসলাম।'),
  Question('HSC','ICT','Binary-তে ১০-এর মান কত?',['1010','1001','1100','1111'],0,'8+2=1010।'),
  Question('HSC','Physics','আলোর বেগ প্রায়—',['3×10⁶ m/s','3×10⁸ m/s','3×10¹⁰ m/s','3×10⁵ m/s'],1,'3×10⁸ m/s।'),
  Question('HSC','Chemistry','Na-এর পারমাণবিক সংখ্যা কত?',['10','11','12','23'],1,'11।'),
  Question('HSC','English','Antonym of "Ancient"?',['Old','Modern','Antique','Past'],1,'Modern।'),
  Question('HSC','Math','sin²θ + cos²θ = ?',['0','1','2','tanθ'],1,'1।'),
  // JOB
  Question('JOB','Bangladesh','বাংলাদেশের সংবিধান কার্যকর হয় কবে?',['১৬ ডিসেম্বর ১৯৭২','২৬ মার্চ ১৯৭১','১০ জানুয়ারি ১৯৭২','৪ নভেম্বর ১৯৭২'],0,'১৬ ডিসেম্বর ১৯৭২।'),
  Question('JOB','Math','একটি সংখ্যার ২০% = ৫০ হলে সংখ্যাটি কত?',['200','250','300','150'],1,'50÷0.2=250।'),
  Question('JOB','English','Correct spelling?',['Occassion','Occasion','Ocassion','Occation'],1,'Occasion।'),
  Question('JOB','GK','জাতিসংঘের সদর দপ্তর কোথায়?',['জেনেভা','নিউইয়র্ক','লন্ডন','প্যারিস'],1,'নিউইয়র্ক।'),
  Question('JOB','Bangla','"সোনার তরী" কার রচনা?',['নজরুল','রবীন্দ্রনাথ','জসীমউদ্দীন','আল মাহমুদ'],1,'রবীন্দ্রনাথ।'),
  Question('JOB','Math','ধারা 2,5,8,11… পরের পদ?',['13','14','15','16'],1,'পার্থক্য 3।'),
  Question('JOB','ICT','WWW-এর পূর্ণরূপ—',['World Wide Web','Web World Wide','World Web Window','Wide World Web'],0,'World Wide Web।'),
  Question('JOB','Bangladesh','বাংলাদেশের সর্বোচ্চ পর্বতশৃঙ্গ কোনটি?',['কেওক্রাডং','সাকা হাফং','তাজিংডং','মদক'],1,'সাকা হাফং।'),
  Question('JOB','English','He is good ___ English.',['in','at','on','for'],1,'good at।'),
  Question('JOB','GK','বিশ্বকাপ ফুটবল কত বছর পর পর হয়?',['2','3','4','5'],2,'4 বছর।'),
  Question('ADMISSION','Bangla','বাংলা সাহিত্যের প্রাচীন যুগের নিদর্শন কোনটি?',['চর্যাপদ','মঙ্গলকাব্য','বৈষ্ণব পদাবলি','পুঁথি সাহিত্য'],0,'চর্যাপদ।'),
  Question('ADMISSION','English','Synonym of "Candid"?',['Frank','Deceptive','Rude','Proud'],0,'Candid = frank।'),
  Question('ADMISSION','Math','log₂ 32 = ?',['4','5','6','8'],1,'2⁵=32।'),
  Question('ADMISSION','General Knowledge','ঢাকা বিশ্ববিদ্যালয় প্রতিষ্ঠিত হয় কবে?',['১৯০৫','১৯২১','১৯৪৭','১৯৭১'],1,'১৯২১।'),
  Question('ADMISSION','ICT','Binary-তে ১০-এর মান কত?',['1010','1001','1100','1111'],0,'1010।'),
];

const categories = ['SSC', 'HSC', 'ADMISSION', 'JOB'];
const defaultSubjects = {
  'SSC': ['Bangla','Math','English','Science','ICT','Bangladesh'],
  'HSC': ['Physics','Chemistry','Biology','Math','Bangla','ICT','English'],
  'ADMISSION': ['Bangla','English','Math','General Knowledge','ICT'],
  'JOB': ['Bangla','Math','English','General Knowledge','ICT','Bangladesh'],
};
Future<List<String>> loadSubjects(String category) async {
  try {
    final r = await http.get(Uri.parse('$apiBase/subjects?category=$category'))
        .timeout(const Duration(seconds: 8));
    if (r.statusCode == 200) {
      final list = jsonDecode(r.body) as List;
      final names = list.map((e) => '${e['name']}').where((e) => e.isNotEmpty).toList();
      if (names.isNotEmpty) return names;
    }
  } catch (_) {}
  return defaultSubjects[category] ?? [];
}
Future<List<String>> loadChapters(String category, String subject) async {
  try {
    final r = await http.get(Uri.parse(
        '$apiBase/chapters?category=$category&subject=${Uri.encodeQueryComponent(subject)}'))
        .timeout(const Duration(seconds: 8));
    if (r.statusCode == 200) {
      final list = jsonDecode(r.body) as List;
      final names = list.map((e) => '${e['name']}').where((e) => e.isNotEmpty).toList();
      if (names.isNotEmpty) return names;
    }
  } catch (_) {}
  return ['অধ্যায় ১', 'অধ্যায় ২'];
}
Future<List<Question>> loadQuestions(String category,
    {String subject = '', String chapter = ''}) async {
  try {
    final r = await http
        .get(Uri.parse('$apiBase/questions?category=$category&subject=${Uri.encodeQueryComponent(subject)}&chapter=${Uri.encodeQueryComponent(chapter)}'))
        .timeout(const Duration(seconds: 8));
    if (r.statusCode == 200) {
      final data = jsonDecode(r.body);
      final list = data is List ? data : (data['questions'] as List? ?? []);
      final qs = list
          .map((e) => Question.fromJson(Map<String, dynamic>.from(e)))
          .where((q) => q.options.length >= 2)
          .toList();
      if (qs.isNotEmpty) return qs;
    }
  } catch (_) {}
  final filtered = sampleQuestions.where((q) =>
      q.category == category &&
      (subject.isEmpty || q.subject == subject) &&
      (chapter.isEmpty || q.chapter == chapter)).toList();
  if (filtered.isNotEmpty) return filtered;
  return sampleQuestions
      .where((q) => q.category == category && (subject.isEmpty || q.subject == subject))
      .toList();
}


class GatePage extends StatefulWidget {
  const GatePage({super.key});
  @override
  State<GatePage> createState() => _GatePageState();
}
class _GatePageState extends State<GatePage> {
  bool? loggedIn;
  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance().then((p) => setState(() =>
        loggedIn = (p.getString('name') ?? '').isNotEmpty &&
            (p.getString('phone') ?? '').isNotEmpty));
  }
  @override
  Widget build(BuildContext context) {
    if (loggedIn == null) {
      return Scaffold(body: Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
        Image.asset('assets/logo.png', height: 120),
        const SizedBox(height: 16),
        const CircularProgressIndicator(color: red),
      ])));
    }
    return loggedIn! ? const HomePage() : const LoginPage();
  }
}

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});
  @override
  State<LoginPage> createState() => _LoginPageState();
}
class _LoginPageState extends State<LoginPage> {
  final name = TextEditingController(), phone = TextEditingController(),
      school = TextEditingController();
  String? education;
  String error = '';
  Future<void> login() async {
    if (name.text.trim().isEmpty || phone.text.trim().isEmpty ||
        education == null || school.text.trim().isEmpty) {
      setState(() => error = 'সব তথ্য দাও: নাম, number, education, school');
      return;
    }
    final p = await SharedPreferences.getInstance();
    await p.setString('name', name.text.trim());
    await p.setString('phone', phone.text.trim());
    await p.setString('class', education!);
    await p.setString('education', education!);
    await p.setString('school', school.text.trim());
    try {
      await http.post(Uri.parse('$apiBase/students'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'name': name.text.trim(), 'phone': phone.text.trim(),
            'class': education, 'education': education, 'school': school.text.trim()}))
          .timeout(const Duration(seconds: 8));
    } catch (_) {}
    if (mounted) {
      Navigator.pushReplacement(context,
          MaterialPageRoute(builder: (_) => const HomePage()));
    }
  }
  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(child: ListView(padding: const EdgeInsets.all(24), children: [
          const SizedBox(height: 24),
          Center(child: ClipRRect(borderRadius: BorderRadius.circular(24),
              child: Image.asset('assets/logo.png', height: 140, width: 140))),
          const SizedBox(height: 16),
          const Center(child: Text('RankUp MCQ',
              style: TextStyle(fontSize: 30, fontWeight: FontWeight.w900))),
          const Center(child: Text('Login করে শুরু করো',
              style: TextStyle(color: Colors.black54))),
          const SizedBox(height: 28),
          for (final f in [
            (name, 'Student Name', Icons.person, TextInputType.name),
            (phone, 'Number (Mobile)', Icons.phone, TextInputType.phone),
            (school, 'School / College Name', Icons.school, TextInputType.text),
          ])
            Padding(padding: const EdgeInsets.only(bottom: 14),
              child: TextField(controller: f.$1, keyboardType: f.$4,
                  decoration: InputDecoration(labelText: f.$2, prefixIcon: Icon(f.$3),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                      filled: true, fillColor: Colors.white))),
          Padding(padding: const EdgeInsets.only(bottom: 14),
            child: DropdownButtonFormField<String>(
              value: education,
              decoration: InputDecoration(labelText: 'Education', prefixIcon: const Icon(Icons.class_),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                  filled: true, fillColor: Colors.white),
              hint: const Text('Select Education'),
              items: categories.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
              onChanged: (v) => setState(() => education = v))),
          if (error.isNotEmpty)
            Padding(padding: const EdgeInsets.only(bottom: 12),
                child: Text(error, style: const TextStyle(color: red, fontWeight: FontWeight.w700))),
          FilledButton(style: FilledButton.styleFrom(backgroundColor: black,
                  padding: const EdgeInsets.symmetric(vertical: 16)),
              onPressed: login, child: const Text('Login')),
        ])),
      );
}

class HomePage extends StatefulWidget {
  const HomePage({super.key});
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  String name = '';
  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance()
        .then((p) => setState(() => name = p.getString('name') ?? ''));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: Row(children: [
            ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: Image.asset('assets/logo.png', height: 38, width: 38)),
            const SizedBox(width: 10),
            const Text('RankUp MCQ',
                style: TextStyle(fontWeight: FontWeight.w900)),
          ]),
          actions: [
            IconButton(
                icon: const Icon(Icons.person),
                onPressed: () async {
                  await Navigator.push(context,
                      MaterialPageRoute(builder: (_) => const ProfilePage()));
                  final p = await SharedPreferences.getInstance();
                  setState(() => name = p.getString('name') ?? '');
                })
          ],
        ),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
                color: black, borderRadius: BorderRadius.circular(22)),
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(height: 6, width: 64, color: red),
                  const SizedBox(height: 12),
                  Text(name.isEmpty ? 'স্বাগতম!' : 'স্বাগতম, $name!',
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 24,
                          fontWeight: FontWeight.w900)),
                  const Text('SSC • HSC • Admission • Job — Practice ও Exam',
                      style: TextStyle(color: Colors.white70)),
                ]),
          ),
          const SizedBox(height: 18),
          const Text('Category বেছে নাও',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          const SizedBox(height: 10),
          for (final c in categories)
            Card(
              child: ListTile(
                contentPadding: const EdgeInsets.all(14),
                leading: CircleAvatar(
                    backgroundColor: black,
                    child: Text(c[0],
                        style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w900))),
                title: Text(c,
                    style: const TextStyle(
                        fontSize: 20, fontWeight: FontWeight.w900)),
                subtitle: Text(c == 'JOB' ? 'চাকরি প্রস্তুতি MCQ' : c == 'ADMISSION' ? 'ভর্তি পরীক্ষা প্রস্তুতি MCQ' : '$c পরীক্ষা প্রস্তুতি MCQ'),
                trailing: const Icon(Icons.arrow_forward_ios, size: 18),
                onTap: () => Navigator.push(context,
                    MaterialPageRoute(builder: (_) => SubjectsPage(category: c))),
              ),
            ),
        ]),
      );
}


class SubjectsPage extends StatelessWidget {
  final String category;
  const SubjectsPage({super.key, required this.category});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text('$category — Subject')),
        body: FutureBuilder<List<String>>(
          future: loadSubjects(category),
          builder: (context, snap) {
            if (!snap.hasData) return const Center(child: CircularProgressIndicator());
            return ListView(padding: const EdgeInsets.all(16), children: [
              const Text('Subject বেছে নাও', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final sub in snap.data!)
                Card(child: ListTile(
                  contentPadding: const EdgeInsets.all(14),
                  leading: const CircleAvatar(backgroundColor: black,
                      child: Icon(Icons.menu_book, color: Colors.white)),
                  title: Text(sub, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
                  subtitle: const Text('অধ্যায় অনুযায়ী MCQ'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 18),
                  onTap: () => Navigator.push(context, MaterialPageRoute(
                      builder: (_) => ChaptersPage(category: category, subject: sub))),
                )),
            ]);
          },
        ),
      );
}

class ChaptersPage extends StatelessWidget {
  final String category, subject;
  const ChaptersPage({super.key, required this.category, required this.subject});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text('$category · $subject')),
        body: FutureBuilder<List<String>>(
          future: loadChapters(category, subject),
          builder: (context, snap) {
            if (!snap.hasData) return const Center(child: CircularProgressIndicator());
            return ListView(padding: const EdgeInsets.all(16), children: [
              const Text('অধ্যায় বেছে নাও', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final ch in snap.data!)
                Card(child: ListTile(
                  contentPadding: const EdgeInsets.all(14),
                  leading: const CircleAvatar(backgroundColor: red,
                      child: Icon(Icons.bookmark, color: Colors.white)),
                  title: Text(ch, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
                  subtitle: const Text('Practice / Exam'),
                  trailing: const Icon(Icons.arrow_forward_ios, size: 18),
                  onTap: () => Navigator.push(context, MaterialPageRoute(
                      builder: (_) => ModePage(category: category, subject: subject, chapter: ch))),
                )),
            ]);
          },
        ),
      );
}

class ModePage extends StatelessWidget {
  final String category, subject, chapter;
  const ModePage({super.key, required this.category, this.subject = '', this.chapter = ''});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text('$category · $subject · $chapter')),
        body: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(children: [
            _modeCard(context, Icons.school, 'Practice',
                'সাথে সাথে উত্তর ও ব্যাখ্যা', false),
            const SizedBox(height: 14),
            _modeCard(context, Icons.timer, 'Exam',
                'সময় ধরে পরীক্ষা, শেষে result', true),
          ]),
        ),
      );
  Widget _modeCard(BuildContext context, IconData icon, String title,
          String sub, bool exam) =>
      Card(
        child: ListTile(
          contentPadding: const EdgeInsets.all(18),
          leading: Icon(icon, color: red, size: 34),
          title: Text(title,
              style:
                  const TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
          subtitle: Text(sub),
          onTap: () => Navigator.push(
              context,
              MaterialPageRoute(
                  builder: (_) =>
                      QuizPage(category: category, subject: subject, chapter: chapter, exam: exam))),
        ),
      );
}

class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});
  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  final name = TextEditingController(),
      phone = TextEditingController(),
      school = TextEditingController();
  String? education;
  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance().then((p) {
      name.text = p.getString('name') ?? '';
      phone.text = p.getString('phone') ?? '';
      final saved = p.getString('education') ?? p.getString('class') ?? '';
      education = categories.contains(saved) ? saved : null;
      school.text = p.getString('school') ?? '';
      if (mounted) setState(() {});
    });
  }

  Future<void> save() async {
    final p = await SharedPreferences.getInstance();
    await p.setString('name', name.text.trim());
    await p.setString('phone', phone.text.trim());
    await p.setString('class', education ?? '');
    await p.setString('education', education ?? '');
    await p.setString('school', school.text.trim());
    try {
      await http
          .post(Uri.parse('$apiBase/students'),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({
                'name': name.text.trim(),
                'phone': phone.text.trim(),
                'class': education ?? '', 'education': education ?? '',
                'school': school.text.trim(),
              }))
          .timeout(const Duration(seconds: 8));
    } catch (_) {}
    if (mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Profile save হয়েছে')));
      Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Student Profile')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          for (final f in [
            (name, 'Student Name', Icons.person),
            (phone, 'Number (Mobile)', Icons.phone),
            (school, 'School / College Name', Icons.school),
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: TextField(
                  controller: f.$1,
                  decoration: InputDecoration(
                      labelText: f.$2,
                      prefixIcon: Icon(f.$3),
                      border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14)),
                      filled: true,
                      fillColor: Colors.white)),
            ),
          Padding(padding: const EdgeInsets.only(bottom: 14),
            child: DropdownButtonFormField<String>(
              value: education,
              decoration: InputDecoration(labelText: 'Education', prefixIcon: const Icon(Icons.class_),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                  filled: true, fillColor: Colors.white),
              hint: const Text('Select Education'),
              items: categories.map((c) => DropdownMenuItem(value: c, child: Text(c))).toList(),
              onChanged: (v) => setState(() => education = v))),
          FilledButton(
              style: FilledButton.styleFrom(backgroundColor: black),
              onPressed: save,
              child: const Text('Save Profile')),
        ]),
      );
}

class QuizPage extends StatefulWidget {
  final String category, subject, chapter;
  final bool exam;
  const QuizPage({super.key, required this.category, this.subject = '', this.chapter = '', required this.exam});
  @override
  State<QuizPage> createState() => _QuizPageState();
}

class _QuizPageState extends State<QuizPage> {
  List<Question> qs = [];
  int index = 0, seconds = 0;
  final answers = <int, int>{};
  Timer? timer;
  bool loading = true, finished = false;

  @override
  void initState() {
    super.initState();
    loadQuestions(widget.category, subject: widget.subject, chapter: widget.chapter).then((v) {
      if (!mounted) return;
      setState(() {
        qs = v;
        loading = false;
        seconds = v.length * 60;
      });
      if (widget.exam) {
        timer = Timer.periodic(const Duration(seconds: 1), (_) {
          if (seconds <= 0) {
            finish();
          } else {
            setState(() => seconds--);
          }
        });
      }
    });
  }

  @override
  void dispose() {
    timer?.cancel();
    super.dispose();
  }

  void finish() {
    timer?.cancel();
    setState(() => finished = true);
  }

  int get score =>
      answers.entries.where((e) => qs[e.key].correct == e.value).length;

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (qs.isEmpty) {
      return Scaffold(
          appBar: AppBar(title: Text(widget.category)),
          body: const Center(child: Text('কোনো MCQ পাওয়া যায়নি')));
    }
    if (finished) return resultPage();
    final q = qs[index];
    final selected = answers[index];
    return Scaffold(
      appBar: AppBar(
        title: Text(
            '${widget.category} ${widget.exam ? "Exam" : "Practice"} ${index + 1}/${qs.length}'),
        actions: [
          if (widget.exam)
            Center(
                child: Padding(
                    padding: const EdgeInsets.only(right: 16),
                    child: Text(
                        '${(seconds ~/ 60).toString().padLeft(2, '0')}:${(seconds % 60).toString().padLeft(2, '0')}',
                        style: const TextStyle(
                            fontWeight: FontWeight.w900, color: red))))
        ],
      ),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        LinearProgressIndicator(
            value: (index + 1) / qs.length, color: red, minHeight: 6),
        const SizedBox(height: 16),
        Card(
            child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Chip(label: Text('${q.subject}${q.chapter.isEmpty ? '' : ' · ${q.chapter}'}')),
                const SizedBox(height: 10),
                Text(q.text,
                    style: const TextStyle(
                        fontSize: 20, fontWeight: FontWeight.w800)),
              ]),
        )),
        const SizedBox(height: 12),
        for (int i = 0; i < q.options.length; i++)
          Card(
            color: !widget.exam && selected != null
                ? (i == q.correct
                    ? const Color(0xFFE8F5E9)
                    : i == selected
                        ? const Color(0xFFFFEBEE)
                        : Colors.white)
                : selected == i
                    ? const Color(0xFFFFF3E0)
                    : Colors.white,
            child: ListTile(
              leading: CircleAvatar(
                  backgroundColor: selected == i ? red : black,
                  child: Text('ABCD'[i],
                      style: const TextStyle(color: Colors.white))),
              title: Text(q.options[i]),
              trailing: !widget.exam && selected != null && i == q.correct
                  ? const Icon(Icons.check_circle, color: Colors.green)
                  : null,
              onTap: (!widget.exam && selected != null)
                  ? null
                  : () => setState(() => answers[index] = i),
            ),
          ),
        if (!widget.exam && selected != null) ...[
          const SizedBox(height: 10),
          Card(
              child: Padding(
            padding: const EdgeInsets.all(16),
            child: Text(
                selected == q.correct
                    ? '✅ সঠিক! ${q.explanation}'
                    : '❌ ভুল। সঠিক: ${q.options[q.correct]}। ${q.explanation}'),
          )),
        ],
        const SizedBox(height: 18),
        Row(children: [
          if (index > 0)
            Expanded(
                child: OutlinedButton(
                    onPressed: () => setState(() => index--),
                    child: const Text('আগের'))),
          if (index > 0) const SizedBox(width: 12),
          Expanded(
              child: FilledButton(
            style: FilledButton.styleFrom(backgroundColor: black),
            onPressed: selected == null
                ? null
                : () => index == qs.length - 1
                    ? finish()
                    : setState(() => index++),
            child: Text(index == qs.length - 1 ? 'Finish' : 'পরের'),
          )),
        ]),
      ]),
    );
  }

  Widget resultPage() => Scaffold(
        appBar: AppBar(title: const Text('Result')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
                color: black, borderRadius: BorderRadius.circular(22)),
            child: Column(children: [
              Image.asset('assets/logo.png', height: 80),
              Text('$score / ${qs.length}',
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 42,
                      fontWeight: FontWeight.w900)),
              Text(
                  qs.isEmpty
                      ? ''
                      : '${(score * 100 / qs.length).toStringAsFixed(0)}% সঠিক',
                  style: const TextStyle(color: Colors.white70)),
            ]),
          ),
          const SizedBox(height: 16),
          const Text('Review',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          for (int i = 0; i < qs.length; i++)
            Card(
                child: ListTile(
              leading: Icon(
                  answers[i] == qs[i].correct
                      ? Icons.check_circle
                      : Icons.cancel,
                  color:
                      answers[i] == qs[i].correct ? Colors.green : red),
              title: Text(qs[i].text),
              subtitle: Text(
                  'তোমার: ${answers[i] == null ? "দাওনি" : qs[i].options[answers[i]!]} • সঠিক: ${qs[i].options[qs[i].correct]}\n${qs[i].explanation}'),
            )),
          const SizedBox(height: 14),
          FilledButton(
              style: FilledButton.styleFrom(backgroundColor: black),
              onPressed: () => Navigator.pop(context),
              child: const Text('Home')),
        ]),
      );
}
