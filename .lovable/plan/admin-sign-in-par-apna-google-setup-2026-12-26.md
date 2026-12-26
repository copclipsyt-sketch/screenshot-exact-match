# Admin sign-in par apna Google setup

## Kya badlega
Admin sign-in ki Google screen par Lovable ki jagah "Jwt Smith Technologies" ka naam aur logo dikhega. Site ka code aur Sign in with Google button waise hi rahenge; sirf Google ka setup aapke apne account par shift hoga. Ye ek baar ka free kaam hai.

## Aapke steps (Google Cloud Console, lagbhag 10 minute)
1. console.cloud.google.com par `jwtsmith.dev@gmail.com` se sign in karke ek naya project banao, naam "Jwt Smith Technologies".
2. Consent screen (Google Auth Platform -> Branding) bharo:
   - App name: Jwt Smith Technologies
   - Support email: jwtsmith.dev@gmail.com
   - Logo: J/S wala square mark (main file de dunga)
   - Authorized domains: site ka domain (publish ke baad ka `lovable.app` address, ya apna domain jab lo)
3. Scopes mein sirf ye teen rakho: email, profile, openid.
4. Credentials -> Create credentials -> OAuth Client ID -> type "Web application".
5. Lovable mein More -> Users -> Settings -> Sign in methods -> Google kholo. Wahan "Your own credentials" ke neeche ek callback URL dikhega; use copy karke Google mein "Authorized redirect URIs" mein paste karo.
6. Google jo Client ID aur Client Secret dega, unhe usi Lovable Google settings page par "Your own credentials" mein daal kar save karo. Secret chat mein mat bhejna.
7. Consent screen ko "In production" par publish karo, warna sirf test users sign in kar payenge.

## Mere steps (aapke setup ke baad)
1. J/S mark ki ek square logo file (120x120 ya bada PNG) aapko download ke liye dunga, Google consent screen ke liye.
2. Aapke credentials save hone ke baad `/admin` sign-in ko browser mein kholkar confirm karunga ki Google screen ab aapka naam dikha rahi hai aur sign-in ke baad dashboard khulta hai.
3. Agar sign-in fail ho (jaise redirect mismatch), to error dekhkar bataunga ki Google ya Lovable settings mein kaunsi line theek karni hai.

## Dhyan rakhne wali baatein
- Google screen par app ke naam ke saath ek address bhi dikhta hai (callback URL ka domain). Wo aapke apne naam ka tabhi hoga jab custom domain connect karoge; tab tak naam aur logo aapke honge, address nahi.
- Sirf 3 basic scopes hain, isliye Google ki lambi verification ki zaroorat nahi padni chahiye; logo lagane par Google brand review maang sakta hai, jisme kuch din lag sakte hain. Tab tak naam dikhega, logo baad mein.
- Admin access pehle jaisa hi rahega: sirf jwtsmith.dev@gmail.com aur aarushi.cmd@gmail.com.

## Technical details
- Code mein koi badlav nahi: `src/routes/auth.tsx` pehle se `lovable.auth.signInWithOAuth("google", ...)` use karta hai, aur ye apne credentials ke saath bhi wahi rehta hai.
- Database, roles aur server functions untouched.
