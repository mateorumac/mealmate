export interface Translations {
  app: {
    name: string;
    tagline: string;
  };
  nav: {
    plan: string;
    discover: string;
    grocery: string;
    profile: string;
  };
  meals: {
    breakfast: string;
    lunch: string;
    dinner: string;
    snack: string;
  };
  welcome: {
    enterEmail: string;
    getStarted: string;
    emailPlaceholder: string;
    installApp: string;
    installInstructionsTitle: string;
    installInstructionsIos: string;
    installInstructionsGeneric: string;
  };
  onboarding: {
    nameQuestion: string;
    avatarLabel: string;
    colorLabel: string;
    dietQuestion: string;
    allergiesQuestion: string;
    noAllergies: string;
    healthQuestion: string;
    noConditions: string;
    hashimotoPhase: string;
    elimination: string;
    maintenance: string;
    hashimotoDisclaimer: string;
    reintroduce: string;
    pickinessQuestion: string;
    notPicky: string;
    littlePicky: string;
    veryPicky: string;
    pickinessHints: {
      normal: string;
      picky: string;
      veryPicky: string;
    };
    dislikedIngredientsQuestion: string;
    dislikedIngredientsHint: string;
    goalQuestion: string;
    biometricsQuestion: string;
    biometricsHint: string;
    sexLabel: string;
    sexOptions: {
      male: string;
      female: string;
      other: string;
    };
    ageLabel: string;
    heightLabel: string;
    weightLabel: string;
    activityLevelQuestion: string;
    activityLevels: {
      sedentary: { label: string; hint: string };
      light: { label: string; hint: string };
      moderate: { label: string; hint: string };
      active: { label: string; hint: string };
    };
    estimatedCalories: string;
    calorieOverrideHint: string;
    householdQuestion: string;
    householdHint: string;
    mealsPerDayQuestion: string;
    next: string;
    back: string;
    finish: string;
    memberIntroTitle: string;
    memberIntroHint: string;
    memberFinish: string;
  };
  dietOptions: {
    omnivore: string;
    vegetarian: string;
    vegan: string;
    pescatarian: string;
    keto: string;
    paleo: string;
  };
  allergenLabels: {
    gluten: string;
    dairy: string;
    nuts: string;
    treeNuts: string;
    eggs: string;
    soy: string;
    shellfish: string;
    fish: string;
    sesame: string;
  };
  conditionLabels: {
    hashimoto: string;
    diabetes: string;
    hypertension: string;
    highCholesterol: string;
    celiac: string;
    ibs: string;
    gout: string;
    kidneyDisease: string;
  };
  goalLabels: {
    loseWeight: string;
    maintain: string;
    gainMuscle: string;
    eatHealthier: string;
    saveTime: string;
    unsure: string;
  };
  swipe: {
    greeting: string;
    prompt: string;
    of: string;
    generatePlan: string;
    keepSwiping: string;
    yum: string;
    nope: string;
    superLike: string;
    discoveredStats: string;
    favorites: string;
    allDiscovered: string;
    noFavorites: string;
    liked: string;
    skipped: string;
    allSwiped: string;
    preparingPlan: string;
    startChoiceTitle: string;
    startChoiceBody: string;
    startToday: string;
    startOnDay: string;
    myRecipes: string;
    addRecipe: string;
    noCustomRecipes: string;
    discoverTitle: string;
    memberModeDone: string;
  };
  plan: {
    weeklyPlan: string;
    swap: string;
    lock: string;
    unlock: string;
    regenerate: string;
    regenerateConfirm: string;
    regenerateWarning: string;
    cancel: string;
    confirm: string;
    dailyTotal: string;
    protein: string;
    carbs: string;
    fat: string;
    calories: string;
    of: string;
    kcalGoal: string;
    remaining: string;
    overGoal: string;
    minutes: string;
    prepTime: string;
    cookTime: string;
    noSwapOptions: string;
    swapTitle: string;
    cookingFor: string;
    staleTitle: string;
    staleBody: string;
    staleRegenerate: string;
    conflictBadge: string;
    lockDropped: string;
  };
  recipe: {
    ingredients: string;
    steps: string;
    servings: string;
    aipBadge: string;
    seleniumBadge: string;
    omega3Badge: string;
    addFavorite: string;
    removeFavorite: string;
    substituteIngredient: string;
    difficulty: {
      easy: string;
      medium: string;
      hard: string;
    };
    recipeName: string;
    recipeNamePlaceholder: string;
    iconLabel: string;
    iconNames: {
      'chef-hat': string;
      soup: string;
      salad: string;
      sandwich: string;
      pizza: string;
      fish: string;
      beef: string;
      egg: string;
      croissant: string;
      cherry: string;
      'ice-cream': string;
      coffee: string;
    };
    ingredientName: string;
    ingredientAmount: string;
    ingredientUnit: string;
    addIngredient: string;
    removeIngredient: string;
    stepPlaceholder: string;
    addStep: string;
    removeStep: string;
    saveRecipe: string;
    deleteRecipe: string;
    deleteRecipeConfirm: string;
    nameRequired: string;
    stepRequired: string;
    mealPlanSection: string;
    mealTypeLabel: string;
    nutritionLabel: string;
    nutritionHint: string;
    nutritionSafetyNote: string;
  };
  grocery: {
    title: string;
    weekOf: string;
    share: string;
    shareSuccess: string;
    bought: string;
    items: string;
    clearChecked: string;
    noPlan: string;
    noPlanCta: string;
    categories: {
      produce: string;
      dairy: string;
      meat: string;
      seafood: string;
      pantry: string;
      frozen: string;
      bakery: string;
      spices: string;
      oils: string;
      beverages: string;
    };
  };
  profile: {
    addProfile: string;
    editProfile: string;
    deleteProfile: string;
    deleteConfirm: string;
    redoSwipe: string;
    redoSwipeConfirm: string;
    mealHistory: string;
    noHistory: string;
    exportData: string;
    clearData: string;
    clearConfirm: string;
    numberOfPeople: string;
    mealsPerDay: string;
    startDay: string;
    monday: string;
    sunday: string;
    language: string;
    languageLabel: string;
    edit: string;
    allergiesCount: string;
    noProfileName: string;
    profilesSection: string;
    preferencesSection: string;
    activitySection: string;
    accountSection: string;
    logout: string;
    logoutConfirm: string;
    dangerZone: string;
    youSection: string;
    householdSection: string;
    addMember: string;
    pickFavorites: string;
    pickFavoritesHint: string;
    makeMainProfile: string;
    makeMainProfileConfirmTitle: string;
    makeMainProfileConfirmBody: string;
    makeMainProfileNeedsInfo: string;
  };
  common: {
    save: string;
    cancel: string;
    delete: string;
    confirm: string;
    close: string;
    loading: string;
    noResults: string;
    error: string;
  };
  days: {
    short: {
      mon: string;
      tue: string;
      wed: string;
      thu: string;
      fri: string;
      sat: string;
      sun: string;
    };
    full: {
      monday: string;
      tuesday: string;
      wednesday: string;
      thursday: string;
      friday: string;
      saturday: string;
      sunday: string;
    };
  };
  months: {
    january: string;
    february: string;
    march: string;
    april: string;
    may: string;
    june: string;
    july: string;
    august: string;
    september: string;
    october: string;
    november: string;
    december: string;
  };
  pickyCategories: {
    vegetables: string;
    fruits: string;
    proteins: string;
    textures: string;
    spices: string;
  };
}

export const translations: Record<'hr' | 'en', Translations> = {
  hr: {
    app: {
      name: 'MealMate',
      tagline: 'Prestani razmišljati što jesti.',
    },
    nav: {
      plan: 'Plan',
      discover: 'Otkrij',
      grocery: 'Kupovina',
      profile: 'Profil',
    },
    meals: {
      breakfast: 'Doručak',
      lunch: 'Ručak',
      dinner: 'Večera',
      snack: 'Užina',
    },
    welcome: {
      enterEmail: 'Unesi svoj email',
      getStarted: 'Započni',
      emailPlaceholder: 'tvoj@email.com',
      installApp: 'Instaliraj aplikaciju',
      installInstructionsTitle: 'Dodaj MealMate na početni zaslon',
      installInstructionsIos: 'Dodirni Podijeli — ikonu s kvadratom i strelicom u traci Safarija — zatim odaberi "Dodaj na Home Screen" i potvrdi s "Dodaj".',
      installInstructionsGeneric: 'Otvori izbornik svog preglednika (obično ⋮ ili ⋯) i odaberi "Instaliraj aplikaciju" ili "Dodaj na početni zaslon".',
    },
    onboarding: {
      nameQuestion: 'Kako se zoveš?',
      avatarLabel: 'Odaberi avatar',
      colorLabel: 'Odaberi boju',
      dietQuestion: 'Kakva je tvoja prehrana?',
      allergiesQuestion: 'Imaš li alergija?',
      noAllergies: 'Nemam alergija',
      healthQuestion: 'Imaš li zdravstvenih stanja?',
      noConditions: 'Nemam zdravstvenih stanja',
      hashimotoPhase: 'Faza Hashimoto protokola',
      elimination: 'Eliminacija',
      maintenance: 'Održavanje',
      hashimotoDisclaimer:
        'Ovo nije medicinski savjet. Konzultiraj se s liječnikom ili nutricionistom prije promjene prehrane.',
      reintroduce: 'Ponovno uvedene namirnice',
      pickinessQuestion: 'Koliko si probirljiv/a s hranom?',
      notPicky: 'Nisam probirljiv/a',
      littlePicky: 'Malo sam probirljiv/a',
      veryPicky: 'Vrlo sam probirljiv/a',
      pickinessHints: {
        normal: 'Jedem gotovo sve, bez posebnih ograničenja',
        picky: 'Nekoliko namirnica radije preskačem',
        veryPicky: 'Držim se poznatih, provjerenih namirnica',
      },
      dislikedIngredientsQuestion: 'Koje namirnice ne voliš?',
      dislikedIngredientsHint:
        'Odaberi namirnice koje ne voliš ili ih želiš izbjegavati. Preskočit ćemo obroke koji ih sadrže.',
      goalQuestion: 'Koji je tvoj cilj?',
      biometricsQuestion: 'Malo o tebi',
      biometricsHint: 'Za precizan cilj kalorija.',
      sexLabel: 'Spol',
      sexOptions: {
        male: 'Muško',
        female: 'Žensko',
        other: 'Ostalo',
      },
      ageLabel: 'Dob',
      heightLabel: 'Visina (cm)',
      weightLabel: 'Težina (kg)',
      activityLevelQuestion: 'Razina aktivnosti',
      activityLevels: {
        sedentary: { label: 'Sjedilački način života', hint: 'Malo ili nimalo vježbe' },
        light: { label: 'Lagano aktivan/na', hint: 'Vježba 1-3 puta tjedno' },
        moderate: { label: 'Umjereno aktivan/na', hint: 'Vježba 3-5 puta tjedno' },
        active: { label: 'Vrlo aktivan/na', hint: 'Vježba 6-7 puta tjedno' },
      },
      estimatedCalories: 'Procijenjeni dnevni cilj kalorija',
      calorieOverrideHint: 'Procjena — slobodno je prilagodi.',
      householdQuestion: 'Za koliko osoba kuhaš?',
      householdHint: 'Ovo određuje količine sastojaka na tvom popisu za kupovinu.',
      mealsPerDayQuestion: 'Koliko obroka dnevno želiš planirati?',
      next: 'Dalje',
      back: 'Natrag',
      finish: 'Završi',
      memberIntroTitle: 'Dodaj člana domaćinstva',
      memberIntroHint: 'Samo njihova ograničenja — alergije, dijeta, zdravstveno stanje. Ciljevi kalorija ostaju na glavnom profilu.',
      memberFinish: 'Dodaj člana',
    },
    dietOptions: {
      omnivore: 'Svejed',
      vegetarian: 'Vegetarijanac',
      vegan: 'Vegan',
      pescatarian: 'Peskatarijanac',
      keto: 'Keto',
      paleo: 'Paleo',
    },
    allergenLabels: {
      gluten: 'Gluten',
      dairy: 'Mliječni proizvodi',
      nuts: 'Orašasti plodovi',
      treeNuts: 'Lupinasto voće',
      eggs: 'Jaja',
      soy: 'Soja',
      shellfish: 'Školjke',
      fish: 'Riba',
      sesame: 'Sezam',
    },
    conditionLabels: {
      hashimoto: 'Hashimoto',
      diabetes: 'Dijabetes',
      hypertension: 'Hipertenzija',
      highCholesterol: 'Povišen kolesterol',
      celiac: 'Celijakija',
      ibs: 'Sindrom iritabilnog crijeva',
      gout: 'Giht',
      kidneyDisease: 'Bolest bubrega',
    },
    goalLabels: {
      loseWeight: 'Smršaviti',
      maintain: 'Održati težinu',
      // Shortened from 'Izgraditi mišiće' / 'Uštedjeti vrijeme': in the goal step's 2-column
      // card grid each label gets roughly half the width it had in the old single-column list,
      // and both original phrases wrapped to two lines there while every other label fit one.
      gainMuscle: 'Ojačati mišiće',
      eatHealthier: 'Jesti zdravije',
      saveTime: 'Uštedi vrijeme',
      unsure: 'Ne znam još',
    },
    swipe: {
      greeting: 'Bok,',
      prompt: 'Sviđa li ti se ovaj obrok?',
      of: 'od',
      generatePlan: 'Generiraj plan',
      keepSwiping: 'Nastavi swipeati',
      yum: 'Njam!',
      nope: 'Ne',
      superLike: 'Super sviđa mi se',
      discoveredStats: 'Otkriveno recepata',
      favorites: 'Favoriti',
      allDiscovered: 'Sva jela su otkrivena!',
      noFavorites: 'Još nemaš favorita. Swipeaj udesno na jela koja voliš.',
      liked: 'sviđa se',
      skipped: 'preskočeno',
      allSwiped: 'To je bilo zadnje jelo!',
      preparingPlan: 'Pripremamo tvoj tjedni plan...',
      startChoiceTitle: 'Kada želiš započeti plan?',
      startChoiceBody: 'Tvoj tjedan obično počinje u {day}. Želiš li započeti danas ili pričekati do {day}?',
      startToday: 'Počni danas',
      startOnDay: 'Počni u {day}',
      myRecipes: 'Moji recepti',
      addRecipe: 'Dodaj recept',
      noCustomRecipes: 'Još nemaš vlastitih recepata. Dodirni + da dodaš svoj prvi.',
      discoverTitle: 'Otkrij recepte',
      memberModeDone: 'Spremljeno! {name} ima svoje omiljene okuse.',
    },
    plan: {
      weeklyPlan: 'Tjedni plan',
      swap: 'Zamijeni',
      lock: 'Zaključaj',
      unlock: 'Otključaj',
      regenerate: 'Regeneriraj',
      regenerateConfirm: 'Regeneriraj plan?',
      regenerateWarning:
        'Ovo će zamijeniti sve nezaključane obroke novim prijedlozima.',
      cancel: 'Odustani',
      confirm: 'Potvrdi',
      dailyTotal: 'Dnevni unos',
      protein: 'Proteini',
      carbs: 'Ugljikohidrati',
      fat: 'Masti',
      calories: 'Kalorije',
      of: 'od',
      kcalGoal: 'kcal cilja',
      remaining: 'preostaje',
      overGoal: 'iznad cilja',
      minutes: 'min',
      prepTime: 'Priprema',
      cookTime: 'Kuhanje',
      noSwapOptions: 'Nema dostupnih zamjena',
      swapTitle: 'Zamijeni obrok',
      cookingFor: 'Kuhamo za',
      staleTitle: 'Domaćinstvo se promijenilo',
      staleBody: 'Regeneriraj plan za ovaj tjedan da odgovara trenutnom domaćinstvu?',
      staleRegenerate: 'Regeneriraj',
      conflictBadge: 'sadrži {allergen} — {name}',
      lockDropped: 'Zaključani obrok "{name}" uklonjen ({reason}) i zamijenjen novim.',
    },
    recipe: {
      ingredients: 'Sastojci',
      steps: 'Koraci',
      servings: 'Porcije',
      aipBadge: 'AIP prikladno (autoimuni protokol)',
      seleniumBadge: 'Bogato selenom',
      omega3Badge: 'Bogato omega-3',
      addFavorite: 'Dodaj u favorite',
      removeFavorite: 'Ukloni iz favorita',
      substituteIngredient: 'Zamijeni sastojak',
      difficulty: {
        easy: 'Lako',
        medium: 'Srednje',
        hard: 'Teško',
      },
      recipeName: 'Naziv recepta',
      recipeNamePlaceholder: 'npr. Bakina juha od povrća',
      iconLabel: 'Ikona',
      iconNames: {
        'chef-hat': 'Kuharska kapa',
        soup: 'Juha',
        salad: 'Salata',
        sandwich: 'Sendvič',
        pizza: 'Pizza',
        fish: 'Riba',
        beef: 'Meso',
        egg: 'Jaje',
        croissant: 'Pecivo',
        cherry: 'Voće',
        'ice-cream': 'Desert',
        coffee: 'Piće',
      },
      ingredientName: 'Sastojak',
      ingredientAmount: 'Količina',
      ingredientUnit: 'Mjera',
      addIngredient: 'Dodaj sastojak',
      removeIngredient: 'Ukloni sastojak',
      stepPlaceholder: 'Opiši ovaj korak...',
      addStep: 'Dodaj korak',
      removeStep: 'Ukloni korak',
      saveRecipe: 'Spremi recept',
      deleteRecipe: 'Izbriši recept',
      deleteRecipeConfirm: 'Jesi li siguran/na da želiš izbrisati ovaj recept?',
      nameRequired: 'Unesi naziv recepta',
      stepRequired: 'Dodaj barem jedan korak',
      mealPlanSection: 'Uključi u tjedni plan (neobavezno)',
      mealTypeLabel: 'Za koje obroke odgovara?',
      nutritionLabel: 'Nutritivne vrijednosti (po porciji)',
      nutritionHint:
        'Dodaj kalorije i makronutrijente da bi se ovaj recept mogao pojaviti u tvom tjednom planu.',
      nutritionSafetyNote:
        'Ne možemo provjeriti alergene ni ostale zdravstvene podatke za ovaj recept — dodaj ga u plan samo ako već znaš da je siguran za tebe.',
    },
    grocery: {
      title: 'Popis za kupovinu',
      weekOf: 'Tjedan od',
      share: 'Podijeli',
      shareSuccess: 'Popis kopiran',
      bought: 'Kupljeno',
      items: 'stavki',
      clearChecked: 'Poništi',
      noPlan: 'Prvo generiraj tjedni plan da bismo napravili popis za kupovinu.',
      noPlanCta: 'Generiraj plan',
      categories: {
        produce: 'Voće i povrće',
        dairy: 'Mliječni proizvodi',
        meat: 'Meso',
        seafood: 'Riba i plodovi mora',
        pantry: 'Špajza',
        frozen: 'Smrznuto',
        bakery: 'Pekarski proizvodi',
        spices: 'Začini',
        oils: 'Ulja',
        beverages: 'Pića',
      },
    },
    profile: {
      addProfile: 'Dodaj profil',
      editProfile: 'Uredi profil',
      deleteProfile: 'Izbriši profil',
      deleteConfirm: 'Jesi li siguran/na da želiš izbrisati ovaj profil?',
      redoSwipe: 'Ponovi swipe upitnik',
      redoSwipeConfirm: 'Ovo će obrisati tvoju povijest swipeanja i favorite te te odvesti natrag na swipe upitnik.',
      mealHistory: 'Povijest obroka',
      noHistory: 'Nema nedavnih obroka',
      exportData: 'Izvezi podatke',
      clearData: 'Obriši podatke',
      clearConfirm: 'Jesi li siguran/na da želiš obrisati sve podatke?',
      accountSection: 'Račun',
      logout: 'Odjava',
      logoutConfirm: 'Jesi li siguran/na da se želiš odjaviti?',
      numberOfPeople: 'Broj osoba',
      mealsPerDay: 'Broj obroka',
      startDay: 'Početak tjedna',
      monday: 'Ponedjeljak',
      sunday: 'Nedjelja',
      language: 'Jezik',
      languageLabel: 'Jezik aplikacije',
      edit: 'Uredi',
      allergiesCount: 'alergija',
      noProfileName: 'Bez imena',
      profilesSection: 'Profili',
      preferencesSection: 'Postavke',
      activitySection: 'Aktivnost i podaci',
      dangerZone: 'Opasna zona',
      youSection: 'Ti',
      householdSection: 'Domaćinstvo',
      addMember: 'Dodaj člana',
      pickFavorites: 'Odaberi omiljene okuse',
      pickFavoritesHint: 'Želiš da {name} odabere svoje omiljene okuse?',
      makeMainProfile: 'Postavi kao glavni profil',
      makeMainProfileConfirmTitle: 'Postavi kao glavni profil',
      makeMainProfileConfirmBody: 'Prije prijenosa trebamo {name} cilj i osnovne podatke za izračun kalorija.',
      makeMainProfileNeedsInfo: 'Unesi cilj i osnovne podatke',
    },
    common: {
      save: 'Spremi',
      cancel: 'Odustani',
      delete: 'Izbriši',
      confirm: 'Potvrdi',
      close: 'Zatvori',
      loading: 'Učitavanje...',
      noResults: 'Nema rezultata',
      error: 'Došlo je do pogreške',
    },
    days: {
      short: {
        mon: 'Pon',
        tue: 'Uto',
        wed: 'Sri',
        thu: 'Čet',
        fri: 'Pet',
        sat: 'Sub',
        sun: 'Ned',
      },
      full: {
        monday: 'Ponedjeljak',
        tuesday: 'Utorak',
        wednesday: 'Srijeda',
        thursday: 'Četvrtak',
        friday: 'Petak',
        saturday: 'Subota',
        sunday: 'Nedjelja',
      },
    },
    months: {
      january: 'Siječanj',
      february: 'Veljača',
      march: 'Ožujak',
      april: 'Travanj',
      may: 'Svibanj',
      june: 'Lipanj',
      july: 'Srpanj',
      august: 'Kolovoz',
      september: 'Rujan',
      october: 'Listopad',
      november: 'Studeni',
      december: 'Prosinac',
    },
    pickyCategories: {
      vegetables: 'Povrće',
      fruits: 'Voće',
      proteins: 'Proteini',
      textures: 'Teksture',
      spices: 'Začini',
    },
  },
  en: {
    app: {
      name: 'MealMate',
      tagline: 'Stop thinking about what to eat.',
    },
    nav: {
      plan: 'Plan',
      discover: 'Discover',
      grocery: 'Grocery',
      profile: 'Profile',
    },
    meals: {
      breakfast: 'Breakfast',
      lunch: 'Lunch',
      dinner: 'Dinner',
      snack: 'Snack',
    },
    welcome: {
      enterEmail: 'Enter your email',
      getStarted: 'Get Started',
      emailPlaceholder: 'you@email.com',
      installApp: 'Install app',
      installInstructionsTitle: 'Add MealMate to your home screen',
      installInstructionsIos: 'Tap Share — the square-and-arrow icon in Safari\'s toolbar — then choose "Add to Home Screen" and confirm with "Add".',
      installInstructionsGeneric: 'Open your browser menu (usually ⋮ or ⋯) and choose "Install app" or "Add to home screen".',
    },
    onboarding: {
      nameQuestion: "What's your name?",
      avatarLabel: 'Choose an avatar',
      colorLabel: 'Choose a color',
      dietQuestion: "What's your diet?",
      allergiesQuestion: 'Do you have any allergies?',
      noAllergies: 'No allergies',
      healthQuestion: 'Do you have any health conditions?',
      noConditions: 'No health conditions',
      hashimotoPhase: 'Hashimoto protocol phase',
      elimination: 'Elimination',
      maintenance: 'Maintenance',
      hashimotoDisclaimer:
        'This is not medical advice. Consult a doctor or nutritionist before changing your diet.',
      reintroduce: 'Reintroduced foods',
      pickinessQuestion: 'How picky an eater are you?',
      notPicky: 'Not picky',
      littlePicky: 'A little picky',
      veryPicky: 'Very picky',
      pickinessHints: {
        normal: 'I eat pretty much anything, no real limits',
        picky: "There's a handful of things I'd rather skip",
        veryPicky: 'I stick to foods I already know I like',
      },
      dislikedIngredientsQuestion: 'Which foods do you dislike?',
      dislikedIngredientsHint:
        "Select the foods you dislike or want to avoid. We'll skip meals that contain them.",
      goalQuestion: "What's your goal?",
      biometricsQuestion: 'A bit about you',
      biometricsHint: 'For an accurate calorie target.',
      sexLabel: 'Sex',
      sexOptions: {
        male: 'Male',
        female: 'Female',
        other: 'Other',
      },
      ageLabel: 'Age',
      heightLabel: 'Height (cm)',
      weightLabel: 'Weight (kg)',
      activityLevelQuestion: 'Activity level',
      activityLevels: {
        sedentary: { label: 'Sedentary', hint: 'Little or no exercise' },
        light: { label: 'Lightly active', hint: 'Exercise 1-3 times a week' },
        moderate: { label: 'Moderately active', hint: 'Exercise 3-5 times a week' },
        active: { label: 'Very active', hint: 'Exercise 6-7 times a week' },
      },
      estimatedCalories: 'Estimated daily calorie target',
      calorieOverrideHint: 'An estimate — feel free to adjust it.',
      householdQuestion: 'How many people are you cooking for?',
      householdHint: "This sets the ingredient amounts on your shopping list.",
      mealsPerDayQuestion: 'How many meals a day do you want to plan?',
      next: 'Next',
      back: 'Back',
      finish: 'Finish',
      memberIntroTitle: 'Add a household member',
      memberIntroHint: "Just their constraints — allergies, diet, health conditions. Calorie goals stay on the main profile.",
      memberFinish: 'Add member',
    },
    dietOptions: {
      omnivore: 'Omnivore',
      vegetarian: 'Vegetarian',
      vegan: 'Vegan',
      pescatarian: 'Pescatarian',
      keto: 'Keto',
      paleo: 'Paleo',
    },
    allergenLabels: {
      gluten: 'Gluten',
      dairy: 'Dairy',
      nuts: 'Nuts',
      treeNuts: 'Tree Nuts',
      eggs: 'Eggs',
      soy: 'Soy',
      shellfish: 'Shellfish',
      fish: 'Fish',
      sesame: 'Sesame',
    },
    conditionLabels: {
      hashimoto: 'Hashimoto',
      diabetes: 'Diabetes',
      hypertension: 'Hypertension',
      highCholesterol: 'High Cholesterol',
      celiac: 'Celiac Disease',
      ibs: 'IBS',
      gout: 'Gout',
      kidneyDisease: 'Kidney Disease',
    },
    goalLabels: {
      loseWeight: 'Lose Weight',
      maintain: 'Maintain',
      gainMuscle: 'Build Muscle',
      eatHealthier: 'Eat Healthier',
      saveTime: 'Save Time',
      unsure: 'Not Sure Yet',
    },
    swipe: {
      greeting: 'Hi,',
      prompt: 'Do you like this meal?',
      of: 'of',
      generatePlan: 'Generate Plan',
      keepSwiping: 'Keep Swiping',
      yum: 'Yum!',
      nope: 'Nope',
      superLike: 'Super Like',
      discoveredStats: 'Recipes Discovered',
      favorites: 'Favorites',
      allDiscovered: 'All dishes discovered!',
      noFavorites: "No favorites yet. Swipe right on dishes you love.",
      liked: 'liked',
      skipped: 'skipped',
      allSwiped: 'That was the last one!',
      preparingPlan: 'Preparing your weekly plan...',
      startChoiceTitle: 'When should your plan start?',
      startChoiceBody: 'Your week normally starts on {day}. Start today instead, or wait until {day}?',
      startToday: 'Start today',
      startOnDay: 'Start {day}',
      myRecipes: 'My Recipes',
      addRecipe: 'Add Recipe',
      noCustomRecipes: "You haven't added any recipes yet. Tap + to add your first.",
      discoverTitle: 'Discover Recipes',
      memberModeDone: "Saved! {name} now has their own flavor picks.",
    },
    plan: {
      weeklyPlan: 'Weekly Plan',
      swap: 'Swap',
      lock: 'Lock',
      unlock: 'Unlock',
      regenerate: 'Regenerate',
      regenerateConfirm: 'Regenerate plan?',
      regenerateWarning:
        'This will replace all unlocked meals with new suggestions.',
      cancel: 'Cancel',
      confirm: 'Confirm',
      dailyTotal: 'Daily Total',
      protein: 'Protein',
      carbs: 'Carbs',
      fat: 'Fat',
      calories: 'Calories',
      of: 'of',
      kcalGoal: 'kcal goal',
      remaining: 'remaining',
      overGoal: 'over goal',
      minutes: 'min',
      prepTime: 'Prep Time',
      cookTime: 'Cook Time',
      noSwapOptions: 'No swap options available',
      swapTitle: 'Swap Meal',
      cookingFor: 'Cooking for',
      staleTitle: 'Your household changed',
      staleBody: "Regenerate this week's plan to match your current household?",
      staleRegenerate: 'Regenerate',
      conflictBadge: 'contains {allergen} — {name}',
      lockDropped: 'Locked meal "{name}" removed ({reason}) and replaced.',
    },
    recipe: {
      ingredients: 'Ingredients',
      steps: 'Steps',
      servings: 'Servings',
      aipBadge: 'AIP Friendly (Autoimmune Protocol)',
      seleniumBadge: 'Selenium Rich',
      omega3Badge: 'Omega-3 Rich',
      addFavorite: 'Add to Favorites',
      removeFavorite: 'Remove from Favorites',
      substituteIngredient: 'Substitute Ingredient',
      difficulty: {
        easy: 'Easy',
        medium: 'Medium',
        hard: 'Hard',
      },
      recipeName: 'Recipe name',
      recipeNamePlaceholder: "e.g. Grandma's vegetable soup",
      iconLabel: 'Icon',
      iconNames: {
        'chef-hat': 'Chef hat',
        soup: 'Soup',
        salad: 'Salad',
        sandwich: 'Sandwich',
        pizza: 'Pizza',
        fish: 'Fish',
        beef: 'Meat',
        egg: 'Egg',
        croissant: 'Baked good',
        cherry: 'Fruit',
        'ice-cream': 'Dessert',
        coffee: 'Drink',
      },
      ingredientName: 'Ingredient',
      ingredientAmount: 'Amount',
      ingredientUnit: 'Unit',
      addIngredient: 'Add ingredient',
      removeIngredient: 'Remove ingredient',
      stepPlaceholder: 'Describe this step...',
      addStep: 'Add step',
      removeStep: 'Remove step',
      saveRecipe: 'Save Recipe',
      deleteRecipe: 'Delete Recipe',
      deleteRecipeConfirm: 'Are you sure you want to delete this recipe?',
      nameRequired: 'Enter a recipe name',
      stepRequired: 'Add at least one step',
      mealPlanSection: 'Include in weekly plan (optional)',
      mealTypeLabel: 'Which meals does this work for?',
      nutritionLabel: 'Nutrition (per serving)',
      nutritionHint: 'Add calories and macros to let this recipe show up in your weekly meal plan.',
      nutritionSafetyNote:
        "We can't check this recipe for allergens or other health info — only add it to your plan if you already know it's safe for you.",
    },
    grocery: {
      title: 'Grocery List',
      weekOf: 'Week of',
      share: 'Share',
      shareSuccess: 'List copied',
      bought: 'Bought',
      items: 'items',
      clearChecked: 'Clear',
      noPlan: 'Generate a weekly plan first so we can build your grocery list.',
      noPlanCta: 'Generate Plan',
      categories: {
        produce: 'Produce',
        dairy: 'Dairy',
        meat: 'Meat',
        seafood: 'Seafood',
        pantry: 'Pantry',
        frozen: 'Frozen',
        bakery: 'Bakery',
        spices: 'Spices',
        oils: 'Oils',
        beverages: 'Beverages',
      },
    },
    profile: {
      addProfile: 'Add Profile',
      editProfile: 'Edit Profile',
      deleteProfile: 'Delete Profile',
      deleteConfirm: 'Are you sure you want to delete this profile?',
      redoSwipe: 'Redo Swipe Quiz',
      redoSwipeConfirm: 'This will clear your swipe history and favorites, and take you back to the swipe quiz.',
      mealHistory: 'Meal History',
      noHistory: 'No recent meals',
      exportData: 'Export Data',
      clearData: 'Clear Data',
      clearConfirm: 'Are you sure you want to clear all data?',
      accountSection: 'Account',
      logout: 'Log Out',
      logoutConfirm: 'Are you sure you want to log out?',
      numberOfPeople: 'Number of People',
      mealsPerDay: 'Meals per Day',
      startDay: 'Week Start Day',
      monday: 'Monday',
      sunday: 'Sunday',
      language: 'Language',
      languageLabel: 'App Language',
      edit: 'Edit',
      allergiesCount: 'allergies',
      noProfileName: 'Unnamed',
      profilesSection: 'Profiles',
      preferencesSection: 'Preferences',
      activitySection: 'Activity & Data',
      dangerZone: 'Danger Zone',
      youSection: 'You',
      householdSection: 'Household',
      addMember: 'Add member',
      pickFavorites: 'Pick favorite flavors',
      pickFavoritesHint: 'Want {name} to pick some favorites?',
      makeMainProfile: 'Make this the main profile',
      makeMainProfileConfirmTitle: 'Make this the main profile',
      makeMainProfileConfirmBody: "Before the transfer, we need {name}'s goal and basic biometrics to calculate calories.",
      makeMainProfileNeedsInfo: 'Enter goal and biometrics',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      confirm: 'Confirm',
      close: 'Close',
      loading: 'Loading...',
      noResults: 'No results',
      error: 'Something went wrong',
    },
    days: {
      short: {
        mon: 'Mon',
        tue: 'Tue',
        wed: 'Wed',
        thu: 'Thu',
        fri: 'Fri',
        sat: 'Sat',
        sun: 'Sun',
      },
      full: {
        monday: 'Monday',
        tuesday: 'Tuesday',
        wednesday: 'Wednesday',
        thursday: 'Thursday',
        friday: 'Friday',
        saturday: 'Saturday',
        sunday: 'Sunday',
      },
    },
    months: {
      january: 'January',
      february: 'February',
      march: 'March',
      april: 'April',
      may: 'May',
      june: 'June',
      july: 'July',
      august: 'August',
      september: 'September',
      october: 'October',
      november: 'November',
      december: 'December',
    },
    pickyCategories: {
      vegetables: 'Vegetables',
      fruits: 'Fruits',
      proteins: 'Proteins',
      textures: 'Textures',
      spices: 'Spices',
    },
  },
};
