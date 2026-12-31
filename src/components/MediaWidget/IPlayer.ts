import { PlaylistController } from "./PlaylistController";
import { Song } from "./song";

interface IPlayer {
  id: string;
	play(song: Song): void;

  playlistController: PlaylistController;
}

export { IPlayer };
