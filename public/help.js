// Search FAQ category headings as well as questions and answers.
const search = document.getElementById('help-search');
const groups = [...document.querySelectorAll('#help-faq .help-group')];
const normalize = value => value.toLowerCase().replace(/&/g, ' and ').replace(/\s+/g, ' ').trim();

function filter() {
  const query = normalize(search.value);
  let count = 0;
  for (const group of groups) {
    const heading = normalize(group.querySelector('h2')?.textContent || '');
    const categoryMatches = heading.includes(query);
    let visible = 0;
    for (const item of group.querySelectorAll('details')) {
      item.hidden = !(categoryMatches || normalize(item.textContent).includes(query));
      if (!item.hidden) visible++;
    }
    group.hidden = visible === 0;
    count += visible;
  }
  document.getElementById('help-count').textContent = count === 0
    ? 'No matching topics. Try another search.'
    : count + ' matching topic' + (count === 1 ? '' : 's');
}
search.addEventListener('input', filter);
filter();

document.getElementById('bug-form').addEventListener('submit',e=>{e.preventDefault();const a=document.getElementById('bug-area').value,b=document.getElementById('bug-problem').value;const url=new URL('https://github.com/NittinChughani/TurnAhead/issues/new');url.searchParams.set('title',a+': '+b);url.searchParams.set('body','Area: '+a+'\nIssue category: '+b+'\n\nPlease describe the issue using fictional data only. Do not include patient names, QR URLs, credentials, logs with private data, or screenshots of real records.');location.assign(url.href);});
