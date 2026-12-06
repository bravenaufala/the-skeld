# The Skeld Mystery: Past Tense Detective Investigation

Built by Group 12 (TRPL 63, Sekolah Vokasi IPB University) for our community service session at BIMBEL AGRITA. This multiplayer browser game runs over a local Wi-Fi hotspot on four student laptops and one projector host. No cloud server needed.

Grade 5 to 10 students play as detectives aboard The Skeld, questioning 10 Among Us crewmates in Act 1 and checking physical evidence across Electrical, Medbay, and Security during Act 2; every prompt tests Simple Past Tense verbs (regular and irregular), past to be (`was`/`were`), or `did`/`did not` structures. Wrong answers cost health stars, and a 60-second discussion lock forces each team to compare notebook clues before voting out the Impostor.

![Full Game Scene Documentation](The_Skeld_Mystery_All_Scenes_Collage.png)

## How the Game Runs

The session splits into three acts and takes around 30 to 35 minutes:

- **Lobby and Role Reveal:** Four teams pick their colors (Red, Blue, Green, Yellow) on separate laptops and hit Ready; the host projector starts the game once everyone locks in.
- **Act 1 (Witness Interrogation):** Teams roam six rooms on the Skeld map and question 10 crewmates. Verified alibis save straight to the Detective Notebook, while wrong grammar choices trigger a "HOLD IT" penalty and drop one health star.
- **Act 2 (Crime Scenes):** Each of the three crime scenes (Electrical, Medbay, Security) has a panicked witness and a glowing evidence spot. Clicking the evidence unlocks a negative or question-form Past Tense confrontation that narrows the suspect list down to Red, Black, and Green.
- **Act 3 (Final Trial):** Teams review their clues during a mandatory 60-second lockout, submit one permanent vote, and watch the verdict and podium appear on the projector alongside individual team certificates.

## Running Locally

You need Node.js installed on the host laptop. Connect the host laptop and the four student laptops to the same Wi-Fi network or mobile hotspot.

```bash
npm install
node server.js
```

When the server starts, it prints the local IP address in the terminal:

- **Host projector:** `http://<local-ip>:3000/host.html`
- **Student laptops:** `http://<local-ip>:3000/`

If port 3000 stays stuck on Windows after a crash, kill the old Node process before starting again:

```cmd
taskkill /F /IM node.exe
```

## Tech Stack and Project Files

The backend uses Express and Socket.IO in `server.js` to sync timers, team progress, health stars, and votes across all five screens. The frontend lives in `public/` using plain HTML5, CSS3, Canvas 2D for dynamic crewmate rendering, and vanilla JavaScript (`public/js/client.js` and `public/js/host.js`).

A full 14-item question bank is also included in `Game_Content_Bank_Full.csv`.
