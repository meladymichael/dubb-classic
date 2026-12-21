/* How two phones' copies of one golfer's 18 scores combine. A score on one phone and blank on the other always wins
   (so two scorers never erase each other); a real disagreement goes to the most recent edit. */
(function(root){
  function merge(local, remote, localTs, remoteTs){
    const out = [];
    for(let i = 0; i < 18; i++){
      const l = local ? local[i] : null, r = remote ? remote[i] : null;
      out.push(r == null ? (l == null ? null : l) : l == null ? r : l === r ? l : (remoteTs > localTs ? r : l));
    }
    return out;
  }
  root.DubbMerge = merge;
  if(typeof module !== "undefined") module.exports = merge;
})(typeof window !== "undefined" ? window : globalThis);
