import {renderToStaticMarkup} from 'react-dom/server';
import Feature from './feature-1';
console.log(renderToStaticMarkup(<div className="ta-ui-island ta-watermelon"><Feature /></div>));
