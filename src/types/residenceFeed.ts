export type DiscussionKind = 'suggestion' | 'ask' | 'notice';
export type FeedKind = DiscussionKind | 'cart' | 'ride';

export type ResidenceFeedEntry = {
  id: string;
  community_id: string;
  kind: FeedKind;
  created_at: string;
  active_at: string;
  username: string | null;
  title: string;
  body: string;
  cart_id: string | null;
  ride_id: string | null;
  total_estimated_amount: number | null;
  target_amount: number | null;
  store_name: string | null;
  pickup_point: string | null;
  available_seats: number | null;
  total_seats: number | null;
  deadline: string | null;
  status: string | null;
  votes: number;
  voted: boolean;
  replies: number;
};

type Post = {
  id: string;
  community_id: string;
  author_id: string;
  kind: FeedKind;
  title: string | null;
  body: string;
  cart_id: string | null;
  ride_id: string | null;
  created_at: string;
};
type Reply = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  parent_id: string | null;
  created_at: string;
};

export type ResidenceFeedTables = {
  residence_access_requests: {
    Row: { community_id: string; user_id: string; created_at: string };
    Insert: never;
    Update: never;
    Relationships: [{
      foreignKeyName: 'residence_access_requests_user_id_fkey';
      columns: ['user_id'];
      isOneToOne: false;
      referencedRelation: 'profiles';
      referencedColumns: ['id'];
    }];
  };
  residence_posts: {
    Row: Post;
    Insert: Pick<Post, 'community_id' | 'title' | 'body'> & { kind: DiscussionKind };
    Update: never;
    Relationships: [];
  };
  residence_votes: {
    Row: { post_id: string; user_id: string };
    Insert: { post_id: string };
    Update: never;
    Relationships: [];
  };
  residence_replies: {
    Row: Reply;
    Insert: Pick<Reply, 'post_id' | 'body' | 'parent_id'>;
    Update: never;
    Relationships: [{
      foreignKeyName: 'residence_replies_author_id_fkey';
      columns: ['author_id'];
      isOneToOne: false;
      referencedRelation: 'profiles';
      referencedColumns: ['id'];
    }];
  };
};
