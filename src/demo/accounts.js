// Temporary demo sign-ins. These ship in the public JavaScript bundle, so they
// are not secret: never reuse a real password or put real data in the demo.
export const DEMO_PASSWORD='Relay-Demo-2026';
export const DEMO_NAME='Kiran #OG';
export const DEMO_ACCOUNTS=[
 {key:'owner',name:DEMO_NAME,email:'owner@relay.demo',role:'super_admin',label:'Super Admin',department:'Platform'},
 {key:'admin',name:DEMO_NAME,email:'admin@relay.demo',role:'admin',label:'Company Admin',department:'Operations'},
 {key:'ceo',name:DEMO_NAME,email:'ceo@relay.demo',role:'ceo',label:'CEO',department:'Leadership'},
 {key:'manager',name:DEMO_NAME,email:'manager@relay.demo',role:'manager',label:'Manager',department:'Product & Engineering'},
 {key:'employee',name:DEMO_NAME,email:'employee@relay.demo',role:'employee',label:'Employee',department:'Engineering'},
 {key:'ba',name:DEMO_NAME,email:'priya@relay.demo',role:'employee',department:'Business Analysis'},
 {key:'qa',name:DEMO_NAME,email:'taylor@relay.demo',role:'employee',department:'Quality Assurance'}
];

// Browsers that opened an earlier demo still hold the original sample names.
const FORMER_NAMES=new RegExp('Alex Morgan|Riley Brooks|Casey Chen|Jordan Lee|Sam Rivera|Priya Nair|Taylor Kim','g');
export const hasFormerNames=db=>db.users.some(user=>user.name.match(FORMER_NAMES));
export const renameFormerPeople=db=>JSON.parse(JSON.stringify(db).replace(FORMER_NAMES,DEMO_NAME));
