# The receptionist and your Guest badge (V328)

Applies to V329.

## How to get your Guest badge
1. **Walk up to the receptionist.** Tap her, or press Take me there (she is locked on when you land). When you arrive she starts talking. You can also press Connect when the pad goes green near her, or press Talk on the pad, or type `Omni Reception talk`.
2. **Choose "Get a Guest badge".**
3. **Read the one line** (the badge stays on this device; this is a showcase, so do not use a real password) and, if you like, type a **name** for the badge. The name is optional.
4. **Choose "Take the badge".** She hands you the badge, a small cube on the ID tab. Its Identity face is lit and the **gates are open** to you.
5. **Choose "Take me to the gates"** and you are walked there.

## The pad
The OmniPad is a box at the bottom right, above the right-hand pad. Closed it is one bar showing the signal light and what it hears. It slides up by itself when she talks or something is refused, and slides back down after about twelve quiet seconds and while you walk. Tap the bar to open or close it. Tabs: **Go** (Take me there), **Talk** (her line and your choices), **ID** (your badge cube, and the file buttons).

## Coming back
Your badge is saved on this device (local storage). Next time she says "Welcome back", the gates are open, and the target starts on the gates instead of on her. On the ID tab: **Export** saves your profile as a file, **Import** reads one (a file can only give a Guest badge, never more), **Forget me** removes the badge and the visit count. Private browsing or blocked storage means the badge lasts only for that visit.

## Her body
She is one large circle (a full-length figure; head and body together) that turns to face you. It shows a drawn figure (the eyes blink, the mouth moves while she talks) until a video is attached: `Omni Reception face video(assets/face.mp4)`, and `Omni Reception face video(off)` goes back to the drawn face. The video must be a file in assets/, a blob: or an https address. It plays muted and looping; some phones wait for a first tap.

## Commands
`Omni Reception talk | say choice(1) | badge | forget | face video()`.

## Notes
- This is not security. Anyone with the device can change the saved profile, and Member badges need accounts (later).
- Not tested on a phone yet.
