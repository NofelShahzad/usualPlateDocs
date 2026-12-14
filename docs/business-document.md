# UsualPlate: Business Document

12 December 2026 · Nofel Shahzad

Live version: https://claude.ai/artifact/8pA4RdVy6LMyoLHZVLG6gM

## Khulasa

UsualPlate ek SaaS product hai jo Pakistan ke restaurants ko monthly subscription par becha jayega, aur pehla mahina free trial hai. Har restaurant ko apna customizable menu, QR ordering, kitchen screen aur POS milta hai, aur platform ka malik sab restaurants ko ek admin panel se manage karta hai.

Customer table ka QR scan karke order se bill tak sab kuch apne phone se karta hai. Meal preferences (diet, allergy, mirch, napasand cheezein) menu ko us ke hisaab se badalti hain aur order ke saath kitchen tak pohanchti hain.

**Unique selling point:** poora ordering flow, aur us ke andar aisi meal preferences jo ek dafa set hon, menu ko badlein, kitchen ticket par nazar aayen aur agli visit par yaad rahen.

**Product kaun kharidta hai:** restaurant ka malik, monthly subscription par. Customer ke liye istemal muft hai aur koi app install nahi karni parti.

## Masla aur hal

Rush ke waqt waiter har table par nahi ho sakta, aur customer ki pasand aksar zabani batane mein reh jati hai.

| Masla | Hal |
| --- | --- |
| Customer menu, order aur bill ke liye waiter ka intezar karta hai | QR scan se menu, order aur bill phone par |
| Zabani order mein ghalti hoti hai | Order likha hua seedha staff aur kitchen ki screen par |
| Allergy ya kam mirch ki baat kitchen tak nahi pohanchti | Preferences har order ticket par saaf nazar aati hain |
| Customer ko samajh nahi aata kaun si dish us ke liye munasib hai | "Aap ke liye" section aur allergy warning |
| Malik ko live pata nahi hota ke floor par kya ho raha hai | Tables, orders aur sales ek screen par |

## SaaS platform aur panels

Ek hi platform par kai restaurants chalte hain, aur har restaurant sirf apna menu, orders aur data dekh sakta hai.

| Panel | Kaun istemal karta hai | Kya karta hai |
| --- | --- | --- |
| Admin panel | Platform ka malik | Restaurant accounts banana, chalu ya band karna, free trial, subscription plans aur payments, har restaurant ka status, support |
| Restaurant panel | Restaurant ka malik ya manager | Menu, tables aur QR codes, staff accounts, tax rate, sales reports |
| POS | Cashier aur waiter | Order dalna, bill banana, split, cash ya card payment darj karna, raseed |
| Kitchen screen | Kitchen staff | Orders, timer, preferences aur allergy alert |
| Customer menu | Customer, QR scan se | Home page ke 6 cards: order, waiter bulana, order status, games, rewards, review; aur bill |

### Restaurant ka account kaise banega

1. Restaurant hamari team se rabta karta hai. Website par khud register karne ka option nahi hai.
2. Hamari team admin panel se us ka account banati hai aur login malik ko deti hai.
3. Menu, tables aur tax rates dale jate hain, shuru mein hamari team madad karti hai.
4. System har table ka QR code banata hai, jo print ho kar table par lagta hai.
5. Test order ke baad restaurant live hota hai, aur us din se ek mahine ka free trial shuru hota hai.

### Customizable menu

Har restaurant apna menu khud banata aur jab chahe badalta hai:

- Categories, dishes, tasveerein, prices aur deals
- Sizes aur extras, har ek ki apni price
- Ingredients, allergens, diet tags aur spice level, jin par meal preferences chalti hain
- Restaurant ka logo aur rang
- Dish khatam ho to ek tap se "available nahi"

### POS system

POS QR orders aur staff ke dale hue orders ko ek hi jagah jama karta hai. Is se dine-in, takeaway aur QR istemal na karne wale customers ka hisaab bhi usi system mein rehta hai. Din ke aakhir mein cash aur card ki closing report banti hai.

Prototype mein POS ab is tarah chalta hai. Yeh sirf demo hai, asal development baad mein alag repo mein hogi.

**Har restaurant ka data alag.** Har restaurant ke orders, payments aur reports alag rakhe jate hain. Demo mein do restaurants hain: Khyber Koyla Karahi aur Lahore Grill House. Server ek restaurant ke staff ko doosre restaurant ka data na dikhata hai na badalne deta hai. Pehle har phone par wahi 5 orders is liye aate the ke server mein sirf ek mushtarka data tha aur kisi restaurant ki pehchan nahi thi.

**Portal.** POS aur super admin dono UsualPlate ke dashboard portal hain. Yeh asal mein desktop ya laptop par chalne ke liye bane hain: baayein taraf menu, aur beech mein kaam ki screen. Mobile par bhi theek chalte hain, aur wahan menu ek button ke peeche chala jata hai. Portal par upar sirf product ka naam "UsualPlate" aata hai, kisi restaurant ka nahi. Restaurant ka naam sirf us ki printed receipt par chhapta hai.

**Login.** Restaurant ka staff apni email aur password se login karta hai. Us ke baad Google Authenticator ka 6 hindson wala code mangta hai (two-step sign-in):

- Pehli dafa login par screen par QR code aata hai. Staff Google Authenticator app mein "Scan a QR code" se use scan karta hai. Agar scan na ho sake to wahin likhi hui setup key app mein type kar sakta hai.
- Us ke baad har login par app mein jo code chal raha ho, woh dalna hota hai. Code har 30 second baad badalta hai.
- Login se hi pata chalta hai ke banda kis restaurant ka hai aur us ka role kya hai, is liye restaurant chunne ki zaroorat nahi.
- Demo mein QR wale step ko "Skip for this demo" se chhoda ja sakta hai. Asal product mein yeh option nahi hoga.

**Roles.** Har role ko sirf apne kaam nazar aate hain, aur server bhi baqi kaam rok deta hai.

| Role | Kya kar sakta hai |
| --- | --- |
| Owner | Sab kuch: order, kitchen ko bhejna, tables assign, cancel, payment, har had tak discount, refund, dashboard, cash closing, settings (service charge, delivery fee) |
| Manager | Owner jaisa, settings ke siwa; discount 25% tak |
| Floor manager | Tables waiters ko assign karna, orders lena aur dekhna, cancel |
| Waiter | Sirf apni assigned tables par order lena, badalna aur kitchen ko bhejna |
| Cashier | Checkout, bill, payment, receipt, discount 10% tak, cash closing |

**POS mein kya hai:**

- Dine-in floor: tables, waiter ka naam aur order ka haal.
- Takeaway aur delivery: customer ka naam, phone aur pata. Delivery par delivery fee lagti hai.
- Order banana:
  - Menu categories, search, sizes, mirch ka darja aur kya nikalna hai.
  - Add-ons jaise extra gravy ya butter tarka.
  - Special instructions aur quantity.
- Kitchen ko bhejna, jis ke baad order kitchen screen par live aata hai.
- Checkout:
  - Discount wajah ke saath, role ki had tak.
  - Dine-in par service charge.
  - Tax cash par 16%, card ya wallet par 8%.
  - Kai payments ek bill mein, jaise kuch card se aur baqi cash se. Har hisse par apne tareeqe ka tax lagta hai.
  - Cash mein baqi paisay (change) ka hisaab.
- Invoice number aur printable receipt.
- Order history: cancel aur void wajah ke saath, aur refund (sirf owner ya manager).
- Dashboard:
  - Aaj ki aur 7 din ki sales, orders, average bill.
  - Pending, completed, cancelled aur refunds.
  - Payment methods, best-selling items, ghante ke hisaab se sales, aur recent transactions.
- Cash closing: gine hue cash ka muqabla system ke cash se.

**Menu module (owner aur manager).** Portal ke Menu module mein:
- Dish jodna, badalna aur hatana (CRUD): naam, category, photo (optional: list se chunein ya apni photo upload karein), description, sizes aur har size ki qeemat, veg, mirch ka darja, kya cheez nikalwai ja sakti hai, allergens aur diet tags.

**Categories aur meal preferences:** owner, manager aur super admin menu module se categories bana, badal, upar neeche aur hata sakte hain. Isi tarah meal preferences ki list (diet, allergies, leave out) mein naya option daal, naam badal ya hata sakte hain. Naam badalne ya hatane par us option wali dishes bhi khud update hoti hain. Customer ko yehi list nazar aati hai. Spice level Mild, Medium, Hot hi rehta hai. Floor manager, waiter aur cashier yeh nahi badal sakte.
- Ek tap se dish ko "sold out" ya dobara "available" karna.
- Categories jodna, naam badalna, tarteeb badalna, aur khaali category hatana.
- Tabdeeli foran customer ke phone, kitchen aur POS par nazar aati hai.
- Hatai hui dish purane orders aur reports mein apne naam aur qeemat ke saath rehti hai.
- Har restaurant ka menu alag hai. Demo mein Lahore Grill House ka menu chhota hai aur qeematein alag hain.

**Staff & HR module (owner aur manager).** Is mein teen hisse hain:
- **Staff:** staff ka account banana, aur naam, role, phone, shift, joining date aur tankhwah badalna. Account band ya chalu karna (band karte hi woh log out ho jata hai), Google Authenticator reset karna, aur staff hatana. Manager sirf floor manager, waiter aur cashier ko sambhal sakta hai. Owner aur manager ke accounts sirf owner (ya UsualPlate) badal sakta hai. Koi apna account band nahi kar sakta aur apna role nahi badal sakta.
- **Attendance:** har din ka clock in aur clock out, aur Present, Late, Absent, Leave ya Day off.
- **Payroll:** mahine ka andaza. Tankhwah ko 26 kaam ke dinon se taqseem karke, kaam ya chhutti wale dinon se zarb diya jata hai.

**Date filter.** Portal ki lists mein tarikh ka filter hai (Aaj, 7 din, 30 din, Sab, ya apni pasand ki "se" aur "tak" tarikh). Yeh POS ke dashboard aur order history mein, aur super admin ke dashboard, orders, payments aur activity mein lagta hai. Dashboard ki sales, bills, average bill, din ke hisaab se sales, payment methods, best-selling items aur ghante ke hisaab se sales sab chuni hui tarikhon ke hain.

**Customer ko tone.** Kitchen jab order ka status badle (cooking, ready ya served), to customer ke phone par tone bajti hai, phone vibrate karta hai aur paigham aata hai.

**Super admin.** Platform ka malik har restaurant ki POS sales, orders, payments aur activity (kis ne kab kya kiya) dekh sakta hai. Woh kisi restaurant ka POS band ya chalu kar sakta hai. Super admin har restaurant ka menu (CRUD) aur staff (Staff & HR) bhi sambhal sakta hai. Orders aur payments woh badal nahi sakta, sirf dekh sakta hai.

## Customer ka home page

Customer QR scan karta hai to pehle ek home page khulta hai jis par chhe (6) cards hain. Har card ek module kholta hai, aur card par us ka taaza haal likha hota hai, jaise "Cooking in the kitchen" ya "105 points".

| Card | Kya karta hai | Card par kya likha aata hai |
| --- | --- | --- |
| Live Order | Menu, meal preferences, add person aur order | Basket mein kitni dishes hain |
| Call Waiter | Waiter ko wajah ke saath bulana | Kitni dafa bulaya aur aakhri call ka waqt |
| Order Status | Order kitchen se table tak | Order kis marhale par hai, saath mein jalti hui laal batti |
| Games | Tic Tac Toe: computer, apni table, ya doosri table ke saath | Doosri table ka invite aaya ho to woh |
| Rewards | Points, visit card aur inaam | Points aur member level |
| Review Us | Khane aur service ki raye | Review diya ya nahi |

Har page ke upar "ghar" ka button hai jo wapas home page par le jata hai.

### Live Order

Yeh wahi ordering flow hai jo neeche "Ordering ka poora flow" mein hai: naam, meal preferences, apna menu, add person, har dish customize, aur kitchen ko bhejna.

- Jab tak kitchen ne cooking shuru nahi ki, naye dishes usi order mein jurti hain, aur customer order badal ya cancel kar sakta hai. Kitchen ticket par "UPDATED" aata hai.
- Cooking shuru hone ke baad naye dishes alag order mein jati hain.

### Call Waiter

Customer wajah chunta hai, taake waiter pehle chakkar mein hi woh cheez le aaye:

- Paani
- Tissues
- Extra raita ya chutney
- Plates ya cutlery
- Bill
- Table saaf karna
- Kuch aur

Manager ki screen par tone bajti hai, aur upar laal patti aati hai: table number, wajah, waqt, aur aaj us table ne kitni dafa bulaya. "Attended" dabane se patti hat jati hai, lekin har call ka record "Waiter calls" tab mein rehta hai. Jo table baar baar bulaye, wahan service dheemi hai.

### Order Status

Chaar marhale: order mila, staff ne accept kiya, kitchen mein ban raha hai, table ki taraf aa raha hai. Status kitchen screen se live badalta hai. Yahin se customer "Change order", "Order more", waiter bulana aur bill dekhna kar sakta hai. Order na ho to "No order yet" aur menu ka button.

### Games

Games mein ek hi game hai: **Tic Tac Toe**. Teen line mein teen nishan lagane wala jeetta hai. Teen tareeqe se khela jata hai:

| Tareeqa | Kaise |
| --- | --- |
| Computer ke saath | Customer akela computer se khelta hai. Computer jaan boojh kar kabhi kabhi ghalti karta hai, taake jeetna mumkin ho. |
| Apni table par, do players | Ek hi phone par, X aur O baari baari. Phone ek doosre ko pakrate hain. |
| Doosri table ke saath | Customer table number chun kar invite bhejta hai. Doosri table ke phone par invite aata hai (tone aur paighaam ke saath), aur woh "Play" ya "No thanks" dabata hai. Phir dono apne apne phone se khelte hain, aur har chaal live doosre phone par nazar aati hai. |

- Invite 5 minute tak khula rehta hai.
- Doosri table ko sirf table number aur pehla naam nazar aata hai.
- Har round ke baad score jurta hai. "Play again" par pehli chaal doosra player chalta hai.
- Koi "Leave game" dabaye to doosre phone par likha aata hai ke woh table game chhor gayi.
- **Agla phase:** game jeetne par reward points (har visit mein ek dafa, sirf computer ya doosri table se jeetne par; ek phone par apas mein khelne par nahi). Pehle version mein game sirf mazay ke liye hai.
- Har table ka QR link apna table number saath rakhta hai (index.html?table=7), isi se invite sahi table tak pohanchta hai.

### Rewards

Customer sirf mobile number aur naam se member banta hai. Koi app ya password nahi, number hi card hai.

| Kaam | Points |
| --- | --- |
| Har Rs 100 ka bill | 1 point |
| Review dena | 20 points |
| Member banna | 50 points |

| Inaam | Points |
| --- | --- |
| Free soft drink | 100 |
| Free kheer ya gulab jamun | 250 |
| Bill par Rs 500 kam | 500 |
| Har 5vi visit par naan free | Visit card |

- Member level: Bronze, 400 points par Silver, 1000 par Gold.
- Inaam claim karne par ek code milta hai (jaise KK-4821), jo customer waiter ko dikhata hai.
- Member banne se pehle kamaye points intezar karte hain, aur join karte hi mil jate hain.
- Manager ki "Rewards" tab mein members, un ke points, visits aur claim kiye inaam nazar aate hain.
- Points ke rules aur inaam restaurant khud tay karta hai.
- Plans ki table ke mutabiq Rewards Premium plan mein hai.

### Review Us

Customer stars deta hai: overall, aur alag se khana, service aur safai. Phir "kya acha ya bura laga" ke tags chunta hai (jaise Tasty food, Slow service, Food was cold), aur chahe to likh bhi sakta hai.

- **4 ya 5 stars:** customer se kaha jata hai ke Google par bhi review de. Is se naye customer restaurant ko dhoondte hain.
- **1 se 3 stars:** review pehle manager ke paas jata hai, Google par nahi. Manager ki screen par tone bajti hai aur laal patti aati hai: "Visit the table before they leave". Is tarah shikayat customer ke jane se pehle door ho sakti hai.
- Manager ki "Reviews" tab mein average stars (overall, khana, service, safai), sab se zyada aane wale tags, aur har review hota hai.

## Ordering ka poora flow

Customer scan se review tak apne phone par rehta hai. Staff order accept karta aur khana serve karta hai, kitchen sirf apni screen dekhti hai.

```mermaid
flowchart LR
  subgraph Customer ka phone
    A[QR scan] --> A2[Home page<br/>6 cards] --> B[Meal preferences<br/>add person, har ek ki alag]
    B --> C[Apna menu]
    C --> D[Order<br/>har dish customize]
  end
  subgraph Staff
    E[Order accept<br/>allergy ho to tasdeeq]
    H[Serve]
  end
  subgraph Kitchen
    F[Kitchen ticket<br/>preferences saaf nazar]
    G[Khana tayyar]
  end
  D --> E --> F --> G --> H --> I[Khana<br/>ek tap se waiter]
  I --> J[Bill aur payment<br/>barabar ya apna apna]
  J --> K[Raseed aur review<br/>preferences mehfooz]
```

Do jagahen USP dikhati hain: customer pasand batata hai, aur kitchen wahi pasand ticket par dekhti hai.

## Meal preferences

Customer apni pasand ek dafa batata hai, aur menu, order aur kitchen ticket teeno us ke mutabiq chalte hain. Yeh step skip bhi ho sakta hai.

| Preference | Options | System kya karta hai |
| --- | --- | --- |
| Diet | Vegetarian, vegan, high protein, low carb, sugar-free | Munasib dishes "Aap ke liye" mein upar dikhata hai |
| Allergy | Nuts, dairy, gluten, egg, seafood | Dish par warning, kitchen ticket par laal alert |
| Mirch | Kam, medium, tez | Dish ka spice level pehle se select |
| Napasand cheezein | Pyaz, lehsan, dhaniya waghera | Order mein "baghair pyaz" khud lag jata hai, customer badal sakta hai |
| Portion aur extras | Half, full, extra cheese | Price foran update hoti hai |

**Kitchen ticket ki misaal:** `T5 · Chicken Karahi · Full · Kam mirch · Baghair dhaniya · NUT ALLERGY`

**Agli visit:** customer ijazat de to preferences mehfooz rehti hain aur dobara scan par khud lag jati hain.

## Ek phone se sab ka order: Add person

Ek customer apne phone se poori table ka order de sakta hai, aur har shakhs ki preferences aur dishes alag rehti hain.

1. QR scan karne wala "Add person" dabata hai aur naam likhta hai, masalan Sara.
2. Sara ki preferences set hoti hain, ya yeh step skip hota hai.
3. Dish add karte waqt chuna jata hai ke yeh kis ke liye hai.
4. Order ek sath jata hai, lekin kitchen ticket par har dish ke saath naam aur preferences hoti hain.
5. Bill ke waqt system ko pehle se pata hota hai ke kis ne kya order kiya.

Agar doosre log khud QR scan karein to woh bhi isi table ke order mein shamil ho jate hain.

## Bill split

Customer ya cashier do options mein se ek chunta hai, aur dono mein tax shamil hota hai.

- **Barabar split:** total bill tax samet, logon ki tadaad par taqseem.
- **Apna apna order:** har shakhs apni dishes ka bill deta hai, aur us par usi ke order ke hisaab se tax lagta hai.

Misaal Punjab ke rates par: teen log, dishes Rs 2,000. Cash par tax 16% hai to total Rs 2,320, card par 8% hai to total Rs 2,160.

| Shakhs | Dishes (Rs) | Apna order, cash (Rs) | Barabar, cash (Rs) | Apna order, card (Rs) | Barabar, card (Rs) |
| --- | --- | --- | --- | --- | --- |
| Ali | 1,000 | 1,160 | 773.33 | 1,080 | 720 |
| Sara | 600 | 696 | 773.33 | 648 | 720 |
| Hamza | 400 | 464 | 773.33 | 432 | 720 |
| **Total** | **2,000** | **2,320** | **2,320** | **2,160** | **2,160** |

**Share ki hui dish:** naan ya raita jaisi dish "sab ke liye" mark ho sakti hai. Doosre option mein us ki price aur tax un logon mein barabar taqseem hote hain jinhon ne share ki.

### Pakistan mein tax payment ke tareeqe par depend karta hai

Card, wallet ya QR se payment par tax cash se kam hai, is liye bill tab final hota hai jab payment ka tareeqa chuna jaye.

| Ilaqa | Cash | Card, wallet ya QR | Source |
| --- | --- | --- | --- |
| Punjab | 16% | 8% | [Pakera, Nov 2026](https://pakera.pk/restaurant-bill-sales-tax-punjab-sindh-8-percent-card-16-15-percent-cash/) |
| Sindh | 15% | 8%, kuch restaurants 15% | [Pakera, Nov 2026](https://pakera.pk/restaurant-bill-sales-tax-punjab-sindh-8-percent-card-16-15-percent-cash/) |
| Islamabad | 15% | 5% | [Pakera, Nov 2026](https://pakera.pk/islamabad-sales-tax-on-services-rates-ict-15-percent-fbr-list/) |

Yeh rates ek website se hain, sarkari notification se nahi. Launch se pehle tax accountant se confirm karna zaroori hai. Khyber Pakhtunkhwa aur Balochistan ke rates ki tasdeeq abhi baqi hai.

System mein is ka matlab:

- Har restaurant ke do tax rates honge, cash ka alag aur card, wallet ya QR ka alag.
- Customer ko payment se pehle dono totals nazar aayenge.
- Agar ek shakhs cash de aur doosra card, to tax kaise lagega, yeh accountant se poochna hai.
- Punjab mein restaurants ke POS tax authority (PRA) ke [e-IMS system](https://dawn.com/news/1880030) se jor diye ja rahe hain. Pehla sheher Punjab mein ho to yeh integration pehle version mein darkar ho sakti hai.

## Market mein farq

QR ordering, table par payment aur allergy ki maloomat market mein pehle se hain, is liye farq mehfooz preferences se banega jo menu se kitchen ticket tak sath chalti hain.

| Feature | [Butlaroo](https://www.butlaroo.com/platform/qr-ordering) | [Eatcard](https://eatcard.nl/solution/qr-table-order/) | Hamara system |
| --- | --- | --- | --- |
| QR se order aur payment | Hai | Hai | Order pehle version mein, online payment baad mein |
| Order seedha kitchen tak | Hai | Hai | Hai |
| Allergy ki maloomat | Hai | Hai | Hai, kitchen ticket par alert ke saath |
| Diet filter | Hai | Page par zikr nahi | Hai |
| Dish customization | Hai | Page par zikr nahi | Hai, preferences se pehle se bhari hui |
| Bill split | Hai | Page par zikr nahi | Hai, barabar ya apna apna order |
| Ek phone se har shakhs ki alag preferences | Page par zikr nahi | Page par zikr nahi | Hai |
| Preferences agli visit tak mehfooz | Page par zikr nahi | Page par zikr nahi | Hai |

Yeh muqabla sirf in do companies ke product pages par mabni hai. "Page par zikr nahi" ka matlab yeh nahi ke feature maujood nahi. Pakistan ke local systems ka jaiza abhi baqi hai.

## Features

Pehla version sirf woh cheezein rakhta hai jin ke baghair order scan se bill tak nahi pohanchta. Meal preferences pehle version ka hissa hain, kyun ke USP wahi hain.

| Kis ke liye | Pehla version | Baad mein |
| --- | --- | --- |
| Platform admin | Restaurant accounts banana, free trial, plans, subscription status, account band ya chalu karna | Subscription ki automatic payment, platform reports |
| Restaurant malik | Customizable menu, ingredients, tables aur QR, staff accounts, cash aur card ke tax rates, din ki sales, waiter calls ka record, reviews, rewards members | Preferences ki report, kai branches |
| POS aur staff | Order dalna, accept karna, bill, split, cash ya card darj karna, raseed, closing report, waiter calls, floor map | Staff reports, stock |
| Kitchen | Screen par orders, timer, har shakhs ki preferences aur allergy alert | Station ke hisaab se taqseem (tandoor, curry, drinks) |
| Customer | Home page ke 6 cards (Live Order, Call Waiter, Order Status, Games, Rewards, Review Us), QR menu, meal preferences, add person, customization, bill aur split | Online payment, tip, WiFi, aur games jeetne par reward points |

Pehle version mein har shakhs ka hissa system nikalta hai, aur payment cash ya restaurant ki apni card machine se hoti hai.

## Business model

Pehla mahina free hai, us ke baad aamdani har restaurant ki monthly subscription se aati hai. Teen plans hain, Rs 14,999 se Rs 59,999 mahana tak.

| Plan | Monthly price | Kis ke liye | Kya shamil hai |
| --- | --- | --- | --- |
| Basic | Rs 14,999 | Chota cafe | QR menu, meal preferences, order, kitchen screen |
| Standard | Rs 27,999 | Aam restaurant | Basic, POS, add person, bill split, reports |
| Premium | Rs 59,999 | Bara restaurant ya chain | Standard, kai branches, preferences report, rewards |

**Free trial:** pehla mahina, restaurant ke live hone ke din se. Trial khatam hone se 7 din pehle malik ko yaad-dihani aur us mahine ki report milti hai: kitne orders, kitni sales, kitne customers ne preferences set kin.

**Trial ya subscription khatam ho to:** pehle yaad-dihani, phir chand din ki mohlat, us ke baad admin panel se account band. Restaurant ka data mehfooz rehta hai.

**Malik ka faida:** order ki kam ghaltiyan, staff par kam bojh, deals aur extras se bari sale, aur wapas aane wale customers. Yeh andaze hain, pilot restaurant mein naape jayenge.

## Risks aur un ka hal

Sab se bara risk allergy ki ghalat maloomat hai, kyun ke us se kisi ki sehat ko nuqsan ho sakta hai.

| Risk | Hal |
| --- | --- |
| Allergy ki maloomat ghalat ya purani ho | Ingredients restaurant khud confirm kare, allergy wale order par staff tasdeeq kare, app kabhi "100% safe" na kahe |
| Ek restaurant ka data doosre ko nazar aa jaye | Har restaurant ka data shuru se alag rakha jaye, aur launch se pehle is ka test ho |
| Platform band ho to sab restaurants ruk jayen | Monitoring, rozana backup, staff ke paas hath se order lene ka tareeqa |
| Tax ka hisaab ghalat ho | Cash aur card ke rates alag rakhe jayen, har soobe ka qanoon tax accountant se confirm ho |
| Restaurant subscription chor de | Pilot se asal faida sabit karna, menu setup mein madad |
| Customer preferences bharne se uktaye | Chand taps mein mukammal, skip ka option, menu foran khule |
| Kuch customers QR istemal na karein | Waiter POS se un ka order dale |
| Preferences zaati data hain | Sirf ijazat se mehfooz hon, customer jab chahe delete kare |
| Staff naya system na apnaye | Pehle ek restaurant mein pilot aur training |

## Faislay aur agle qadam

Development se pehle yeh faislay zaroori hain:

- [ ] usualplate.com aur usualplate.pk domain lena, aur IPO Pakistan se trademark search
- [ ] Pakistan mein pehla sheher (tax rates aur tax authority isi se tay honge)
- [ ] Subscription prices mein tax shamil hai ya alag lagega
- [ ] Tax accountant se rates, mixed payment aur e-IMS ki tasdeeq

Phir kaam is tarteeb se:

1. Clickable demo banana: customer menu, add person, bill split, kitchen screen, POS aur admin panel.
2. Demo 5 restaurant malikon ko dikha kar un ki raye aur munasib monthly price maloom karna.
3. Pehla version banana.
4. Ek restaurant mein pilot chalana aur order ki ghaltiyan, order ka waqt aur preferences bharne wale customers ginna.
5. Pilot ke nataij ke saath doosre restaurants ko subscription bechna.

## Rabta

UsualPlate ke baare mein teeno se WhatsApp par rabta ho sakta hai.

| Naam | WhatsApp |
| --- | --- |
| Nofel Shahzad | 0334 4381533 |
| Ahmad Ishaq | 0317 4485314 |
| Haziq Nadeem | 0334 4190427 |

## Order update aur us ka record

- **Kitchen ke cooking shuru karne se pehle:** customer apne phone se order khud badal sakta hai.
- **Cooking shuru hone ke baad:** sirf owner, manager aur floor manager order badal sakte hain. Customer "Ask staff to change the order" dabata hai, aur POS mein us table par "Change" ka flag aa jata hai.
- **POS mein tabdeeli:** quantity kam karne ke liye "−" aur item hatane ke liye "Void item", jis ki wajah chunni hoti hai. Item badalna ho to purana void karein aur naya add karein. Naya item waiter bhi mangwa sakta hai, kyun ke woh alag order banta hai.
- **Record:** har tabdeeli order ke saath rehti hai: kya badla (pehle aur ab), kis ne, us ka role, waqt aur wajah. Yeh POS ke table panel, order history, kitchen ticket, customer ke phone aur super admin ke orders mein nazar aata hai. Purani history koi nahi badal sakta.
- **Customer ka phone:** staff ki tabdeeli par tone bajti hai, message aata hai, aur bill khud theek ho jata hai.
- **Dashboard:** "Orders updated" ki ginti aur "Wastage" dikhata hai. Wastage woh items hain jo "Already cooked (wastage)" ki wajah se hataye gaye.
- **Paid ya cancelled order** nahi badalta. Payment ke baad sirf refund hota hai.

## Table ka "Finished eating" status

Khana serve hone ke baad waiter, floor manager, manager ya owner "Finished eating · table still occupied" dabata hai. Table tab tak occupied rehti hai jab tak bill ada na ho jaye. Dine-in floor par ab "Map" ke saath "Columns" view bhi hai, jis mein yeh columns hain: Free, Order received, Cooking, Food ready, Eating, Finished eating.

## Waiter screen (waiter.html)

Order dene ke tareeqe teen hain: customer QR scan karke khud order deta hai, POS se staff order dalta hai, aur ab waiter apne phone se order le sakta hai. Jo customer QR istemal nahi karna chahta, waiter us ki table chunta hai, customer se pooch kar order dalta hai aur kitchen ko bhej deta hai.

- Waiter email, password aur Google Authenticator se login karta hai. Floor manager bhi yeh screen istemal kar sakta hai. Cashier ko POS par bhej diya jata hai.
- **Tables:** pehle sirf waiter ki apni tables nazar aati hain ("My tables"). "All" se baqi tables dekh sakta hai, lekin badal nahi sakta.
- **Order lena:** table chunein, guest chunein ya naya guest add karein, dish ke saath size, spice, leave out, add-ons aur note dalein, phir kitchen ko bhejein.
- **Needs you:** apni tables par ready khana, customer ki call, bill ki request aur order badalne ki request. Har nayi cheez par tone bajti hai, phone vibrate hota hai aur neeche tab par ginti aati hai.
- Waiter khana serve aur "Finished eating" mark kar sakta hai. Payment POS par cashier leta hai.

