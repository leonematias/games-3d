// Sentence boundaries for these books use terminal punctuation, without abbreviations.
export function example(takes,lines,index){
  if(takes.some(t=>!t?.starts)||takes.map(t=>t.text).join(' ')!==lines.join(' ')) return null;
  let offset=0;
  for(const take of takes){
    const words=take.text.split(' '), i=index-offset;
    if(i<words.length){
      const ends=k=>/[.?!][”"]?$/.test(words[k]);
      let from=i, to=i+1;
      while(from>0&&!ends(from-1)) --from;
      while(to<words.length&&!ends(to-1)) ++to;
      return {...take,offset,rate:.82,from:take.starts[from],to:take.starts[to]??Infinity};
    }
    offset+=words.length;
  }
  return null;
}
