import React from 'react';
import {hrefFor} from '../native-beta/routes.mjs';

// Native pages use real destinations for copy link, new tabs and keyboard navigation.
// Same-tab transitions keep the in-memory session and directory filters alive.
export function PageLink({to,navigate,onClick,...props}) {
  const action=onClick || (()=>navigate(to));
  if (!__VN_NATIVE_BETA__ || !to) return <button type="button" {...props} onClick={action}/>;
  return <a {...props} href={hrefFor(to,location.search)} onClick={event=>{
    if (event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || event.currentTarget.target==='_blank') return;
    event.preventDefault();
    action();
  }}/>;
}
