import type {ReactNode} from 'react';
import './setting-help.css';

export function SettingHelp({name,description,children}:{name:string;description:string;children:ReactNode}) {
  return <div className="setting-with-help">
    {children}
    <details className="setting-help-disclosure">
      <summary aria-label={'Ajuda: '+name} title={'Ajuda: '+name}>?</summary>
      <p>{description}</p>
    </details>
  </div>;
}
