import pages from './story.json' with {type:'json'};
import {reader} from '../interactive-reading/reader.js';
import {room} from '../messi-next-pass/room.js';
import * as campaign from './fixtures.js';

reader(pages, controls => room(controls, campaign));
