/// The password reset email is in Hinglish and opens FixKaro's own page. The token stays after "#", so it never reaches web server logs.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  unmarshal({
    resetPasswordTemplate: {
      subject: "FixKaro: naya password banayein",
      body: '<p>Namaste,</p>\n<p>Aapke FixKaro account ka password badalne ki request mili hai. Naya password banane ke liye neeche dabayein.</p>\n<p><a class="btn" href="https://fixkaro.store/reset-password#token={TOKEN}" target="_blank" rel="noopener">Naya password banayein</a></p>\n<p>Agar aapne yeh request nahi ki, to is email ko chhod dein. Aapka purana password chalta rahega. Yeh link kisi ko na bhejein.</p>\n<p>Dhanyavaad,<br/>FixKaro</p>',
    },
  }, users);
  app.save(users);
}, (app) => {
  // Intentionally non-destructive.
});
