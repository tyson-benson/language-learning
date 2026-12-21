// Reuse the same verified course assets, without a second sign-in entry point.
export function studyPage(html,bootName) {
  const shell = 'id="learning-shell"'
  const boot = /src="shared\/boot\.js(?:\?v=\d+)?"/
  if (html.split(shell).length!==2 || !boot.test(html)) throw Error('Missing course bootstrap')
  return html.replace(/ data-identity="[^"]*"/g,'').replace(shell,shell+' data-account-study')
    .replace(boot,'src="'+bootName+'"')
}
