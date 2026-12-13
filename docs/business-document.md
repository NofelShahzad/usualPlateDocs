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
| Customer menu | Customer, QR scan se | Preferences, order, waiter bulana, bill |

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

## Ordering ka poora flow

Customer scan se review tak apne phone par rehta hai. Staff order accept karta aur khana serve karta hai, kitchen sirf apni screen dekhti hai.

```mermaid
flowchart LR
  subgraph Customer ka phone
    A[QR scan] --> B[Meal preferences<br/>add person, har ek ki alag]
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
| Restaurant malik | Customizable menu, ingredients, tables aur QR, staff accounts, cash aur card ke tax rates, din ki sales | Preferences ki report, kai branches |
| POS aur staff | Order dalna, accept karna, bill, split, cash ya card darj karna, raseed, closing report, waiter calls, floor map | Staff reports, stock |
| Kitchen | Screen par orders, timer, har shakhs ki preferences aur allergy alert | Station ke hisaab se taqseem (tandoor, curry, drinks) |
| Customer | QR menu, meal preferences, add person, customization, order status, call waiter, bill aur split | Online payment, tip, review, rewards, games, WiFi |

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
