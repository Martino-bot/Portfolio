const projects = [
  {
    "id": "le-mecene",
    "title": "Le Mécène",
    "year": 2026,
    "category": "Film",
    "role": "Writer and director / Master’s film",
    "story": "Laurent plays with a rose while Clara and Victor watch. How much will they put up with for a way into the art world? Eva Bacchetta and I developed the story together, drawing on our own experiences. I wrote and directed the film for my master’s at LUCA.",
    "image": "media/features/le-mecene.webp",
    "youtube": [],
    "photos": ["media/features/glass.webp", "media/features/lamp.webp", "media/features/caravan.webp", "media/features/set.webp"],
    "photoAlts": ["Victor glances across the table over his wine glass", "Laurent writing by lamplight", "The caravan at night", "On set beside the caravan"]
  },
  {
    "id": "red-tape",
    "title": "Red Tape",
    "year": 2025,
    "category": "Film",
    "role": "Director and production coordinator / Bachelor’s film",
    "story": "For a moment in the truck, the soldier looks lost. Fighting has become routine, and by the time he realises where he is, it’s too late. The dialogue is in Russian and a North Korean dialect. People who fled North Korea helped me translate the Korean lines.",
    "image": "showreel-cover3.png",
    "youtube": ["lTt3Nh-3te0"],
    "excerpt": "media/optimized/truck-scene.mp4",
    "poster": "media/truck.jpg",
    "photos": ["red-tape.png", "about-1.png", "media/about-2.webp"]
  },
  {
    "id": "vermeer",
    "title": "Vermeer",
    "year": 2025,
    "category": "Film",
    "role": "Cinematography / Painting recreations",
    "story": "Maybe Vermeer just wanted to paint a window. Simon Verbeylen’s character would have a whole theory about it. My favourite part was working out how to get that light onto a face, a pearl or a jug of milk.",
    "image": "media/vermeer.jpg",
    "youtube": [
      "zMlLyQ9vt2o"
    ],
    "excerpt": "media/features/vermeer-pearl-excerpt.mp4",
    "poster": "media/features/vermeer-pearl-source.webp",
    "photos": ["media/features/vermeer-milkmaid-source.webp", "media/features/vermeer-pearl-source.webp"],
    "photoAlts": ["Our recreation of The Milkmaid", "Our recreation of Girl with a Pearl Earring"]
  },
  {
    "id": "bomma",
    "title": "Bomma & Bompa",
    "year": 2024,
    "category": "Film",
    "role": "Filming / Family documentary",
    "story": "My grandfather asks if he can come with us. I tell him he has to stay. “Why not?”\n\nWhen I hear him ask, I still feel how helpless I was that day.\n\nI filmed my grandparents in the last weeks of my grandfather’s life. I wanted to remember the way my grandmother talked about him on the phone and how they held hands. What started as a school assignment became something my whole family gets to keep.",
    "recognition": "Full marks with congratulations from LUCA School of Arts.",
    "image": "media/bompa.jpg",
    "youtube": [
      "DcHu2ZEFdmg"
    ],
    "excerpt": "media/features/bomma-hands-excerpt.mp4",
    "poster": "media/features/bomma-hands.webp",
    "photos": ["media/uhd/driver-1920.webp", "media/features/bomma-hands.webp"],
    "photoAlts": ["My grandfather at the wheel, seen from the back seat", "My grandparents’ hands and wedding rings"]
  },
  {
    "id": "ford",
    "title": "Ford Mustang",
    "year": 2024,
    "category": "Automotive",
    "role": "Creator",
    "story": "How do you get a Mustang moving in a still photo? For Ford’s social channels, I cut the car out and moved it a little further with every beat.",
    "image": "ford-mustang.png",
    "youtube": [
      "MErni7Tqt3U"
    ],
    "photos": [
      "media/ford-mustang2.webp"
    ]
  },
  {
    "id": "audi",
    "title": "Audi EV",
    "year": 2024,
    "category": "Automotive",
    "role": "Video editor",
    "story": "I edited this reel for Audi’s social channels for World EV Day. From above, the car becomes a small white dot between the bends in the road and the waves coming in.",
    "image": "audi-etron-gt.png",
    "youtube": [
      "kr07lYuYOkg"
    ],
    "photos": [
      "media/audi-etron-gt2.webp"
    ]
  },
  {
    "id": "racing-tracks",
    "title": "Racing Tracks",
    "year": 2024,
    "category": "Automotive",
    "role": "Camera operator",
    "story": "I filmed personal and professional work at Spa, Le Mans and Zolder, including Ford Mustang at 24-hour races. Fast handheld footage helped me capture the energy at the track as well as the cars.",
    "image": "racing-tracks.png",
    "youtube": [],
    "photos": []
  },
  {
    "id": "chargelink",
    "title": "ChargeLink",
    "year": 2024,
    "category": "Product",
    "role": "Co-founder & product developer",
    "story": "A video transmitter ran out of power on one of Jonas Vanoyenbrugge’s shoots. The director lost the picture mid-take. Jonas and I built ChargeLink so a camera assistant could check every battery from one handheld screen. I wrote the software, designed the interface and tested it with crews.",
    "image": "media/chargelink2.webp",
    "youtube": [],
    "photos": [
      "media/ai/hub-bench.webp",
      "media/left-side-current.webp",
      "chargelink.png"
    ],
    "photoAlts": ["ChargeLink hub prototype on the workbench", "A wireless node on a camera rig", "Early render of the node and handheld display"]
  },
  {
    "id": "knob",
    "title": "The Knob",
    "category": "Product",
    "role": "Product design & firmware · Finished",
    "story": "I use two computers at my desk. I wanted to hear both through one pair of headphones and turn one down without reaching for a mouse. So I built myself a dial.",
    "image": "media/features/knob.webp",
    "youtube": [],
    "photos": [],
    "process": {
      "image": "media/ai/dial-bench.webp",
      "alt": "The first wired breadboard test of The Knob on my workbench",
      "caption": "Early bench build",
      "heading": "I tried to make it miss a turn.",
      "text": "The first version skipped steps if I turned it too quickly. I changed the way the firmware counted them, played audio on both computers and spun the dial as fast as I could.",
      "notes": [["Turn", "Adjust the volume on one computer."], ["Press", "Choose which computer to adjust."], ["HDMI mode", "Switch the monitor between computers."]],
      "link": "See what’s inside the dial"
    }
  },
  {
    "id": "uav",
    "title": "UAV",
    "category": "Product",
    "role": "Aircraft design · Work in progress",
    "story": "I was going to 3D print the entire aircraft. Then I pictured the first bad landing. How much of it would I have to print again just to replace one wing?",
    "image": "media/features/uav.webp",
    "youtube": [],
    "photos": [],
    "process": {
      "image": "media/ai/uav-v25.webp",
      "alt": "Fusion view of the aircraft showing the internal structure of the wings and body",
      "caption": "Fusion model · Version 25",
      "heading": "A wing I can replace.",
      "text": "I split the design into a printed body and two removable foam wings. While I worked in Fusion, I had one AI agent compare materials and another check the weight estimates.",
      "notes": [["Wings", "Removable foam panels"], ["Body", "3D printed in lightweight filament"], ["Structure", "Carbon tubes"]],
      "link": "View the provisional parts list"
    }
  },
  {
    "id": "fighting-stereotypes",
    "title": "Fighting Stereotypes",
    "year": 2024,
    "category": "Film",
    "role": "FilmEU project",
    "story": "I made this non-fiction assignment with fellow FilmEU students from across Europe. We combined interviews and staged moments to explore social stereotypes.",
    "image": "fighting-stereotypes.png",
    "youtube": [
      "pGydiWVXVEM"
    ],
    "photos": []
  },
  {
    "id": "aston",
    "title": "Aston Martin",
    "year": 2024,
    "category": "Automotive",
    "role": "Video editor",
    "story": "Aston Martin was the first brand to give me a brief after seeing my Instagram edits. I took the stop-motion technique I’d been trying out on my own photos and used it for their social channels.",
    "image": "aston-martin.png",
    "youtube": [
      "_Xo8MeMOYPU"
    ],
    "photos": [
      "media/aston-martin1.webp"
    ]
  },
  {
    "id": "het-journaal",
    "title": "Het Journaal",
    "year": 2023,
    "category": "Film",
    "role": "Compositing & broadcast graphics / Student project",
    "story": "Our presenter sat at a green table in front of a green screen. I built the studio around her, right down to the reflection in the desk. I made all the graphics myself to match Het Journaal on VRT, Belgium’s Dutch-language public broadcaster.",
    "image": "media/optimized/het-journaal-1024.webp",
    "youtube": [
      "5-kUYB2ytio"
    ],
    "photos": []
  },
  {
    "id": "coenenvideo",
    "title": "Coenenvideo",
    "year": 2023,
    "category": "Social",
    "role": "Founder & creator",
    "story": "I started cutting up car photos for fun in my second year of film school. My edits passed 10 000 000 views and the account reached 15 000 followers. The 13 reels still on Instagram have over 1 150 000 likes between them. I’ve put the project on pause. I still enjoyed it, but I didn’t want to keep making the same edit just because it worked.",
    "image": "media/features/coenenvideo-studio.webp",
    "youtube": [
      "jOl4QCwfndk",
      "-6WdlFwqjok",
      "pQb5z1YuUus"
    ],
    "photos": []
  },
  {
    "id": "center-parcs",
    "title": "Center Parcs",
    "year": 2023,
    "category": "Social",
    "role": "Content creator",
    "story": "My summer job at Center Parcs was on the entertainment team. When they asked me to make a video, I got to choose which parts of the park to show and how to cut them together.",
    "image": "center-parcs.png",
    "youtube": [
      "98gC1yp5sZw"
    ],
    "photos": []
  },
  {
    "id": "het-plan",
    "title": "Het Plan",
    "year": 2023,
    "category": "Film",
    "role": "Student film",
    "story": "A short film I worked on at LUCA. In these three frames, a windscreen, a dark room and the light at a bar change how much you can read in each face.",
    "image": "het-plan-2.png",
    "youtube": [],
    "photos": [
      "het-plan-3.png",
      "het-plan-4.png"
    ]
  },
  {
    "id": "charleroi",
    "title": "Charleroi",
    "year": 2023,
    "category": "Film",
    "role": "Documentary project",
    "story": "I took my camera to Charleroi for one of my first documentary experiments. How much could I tell you about the city just by choosing what to show you next?",
    "image": "charleroi.png",
    "youtube": [
      "36PZDkbGybQ"
    ],
    "photos": []
  },
  {
    "id": "french-alps",
    "title": "French Alps",
    "year": 2023,
    "category": "Film",
    "role": "Non-fiction project",
    "story": "I filmed this non-fiction piece in the French Alps. The film focuses on the snow, landscape and quiet moments away from the city.",
    "image": "french-alps.png",
    "youtube": [
      "FODNIKcIMYg"
    ],
    "photos": []
  }
];
