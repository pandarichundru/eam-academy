// Supply the selected learner's PIN through the environment when running browser checks.
module.exports = async function unlockProfile(page, id) {
  const variable = 'ACADEMY_PIN_' + id.toUpperCase();
  if (!process.env[variable]) throw new Error('Set ' + variable + ' for this browser check');
  await page.getByLabel('Enter your 4-digit PIN').fill(process.env[variable]);
  await page.getByRole('button', { name: 'Unlock profile' }).click();
};
