// Shared test data for both renderers. No browser storage, recordings or live courses.
import {dashboard, type Studio} from '../platform/studio.ts'

export const actions: string[] = []
const catalog = [
  {id:'fr-test', language:'fr', title:'Paris', languageName:'French'},
  {id:'ja-test', language:'ja', title:'Station', languageName:'Japanese'}
]
const art = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
export const studio: Studio = {
  overview(now) { return dashboard(this, now) },
  reader:{
    course:catalog[1]!, catalog,
    tracks:[{id:'core', title:'Core', icon:'book', art, reader:false}],
    sessions:()=>['Arrivals','Badge desk'].map((title, i)=>({
      id:'session-'+i, title, episode:'B01', level:'Beginner', time:'10 min',
      goal:'Introduce yourself', trackId:'core', started:i===1, done:false
    }))
  },
  progress:{currentTrack:()=>'core', lastSession:()=>'session-1'},
  reviews:{summary:()=>({due:3,total:7}), open:()=>actions.push('review')},
  sync:{status:()=>'device'},
  practice:id=>actions.push(id),
  changeCourse:id=>actions.push(id),
  media:{prepare(){}, play(){}},
  selectTrack(){}, read(){}, navigate(){}
}
