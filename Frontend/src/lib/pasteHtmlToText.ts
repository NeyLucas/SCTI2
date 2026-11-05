export function htmlToFormattedText(html: string): string {
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  
  // Replace <br> and block elements with newlines
  const blocks = tempDiv.querySelectorAll('p, div, br, h1, h2, h3, h4, h5, h6');
  blocks.forEach(block => {
    if (block.tagName.toLowerCase() === 'br') {
      block.replaceWith('\n');
    } else {
      block.insertAdjacentText('afterend', '\n\n');
    }
  });

  // Replace <li> with bullets
  const listItems = tempDiv.querySelectorAll('li');
  listItems.forEach(li => {
    li.prepend('• ');
    li.insertAdjacentText('afterend', '\n');
  });

  // Return text content and remove consecutive multiple newlines
  return tempDiv.textContent?.replace(/\n{3,}/g, '\n\n').trim() || '';
}
