import pages from './story.json' with {type:'json'};
import {reader} from '../interactive-reading/reader.js';
import {room} from './room.js';

reader(pages,room);
