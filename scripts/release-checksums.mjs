import {readdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const directory=process.argv[2]??'release'
const names=(await readdir(directory)).filter(n=>/\.(exe|dmg)$/i.test(n)).sort()
if(!names.length)throw Error('No release artifacts found')
const lines=await Promise.all(names.map(async name=>createHash('sha256').update(await readFile(join(directory,name))).digest('hex')+'  '+name))
await writeFile(join(directory,'SHA256SUMS.txt'),lines.join('\n')+'\n')
console.log(lines.join('\n'))
